"use server";

import { after } from "next/server";
import { and, eq, isNull, notExists, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { addresses, cartItems, carts, customers, orderItems, orders, orderStatusHistory } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { sendEmail } from "@/lib/email";
import { orderConfirmationEmail } from "@/lib/email/order-confirmation";
import { site } from "@/lib/site";
import { paymentMethodSchema, shippingSchema } from "@/lib/validation/checkout";
import { orderAccessToken, orderReceiptPath } from "@/server/order-token";
import { MAX_LINES, MAX_QTY_PER_LINE, priceCart, recordCouponUse } from "@/server/pricing";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { action, ActionError } from "@/server/safe-action";

const PROBLEM_TEXT = {
  unavailable: "is no longer available",
  out_of_stock: "is sold out",
  insufficient_stock: "doesn’t have enough stock",
} as const;

const placeOrderSchema = z.object({
  lines: z
    .array(z.object({ variantId: z.uuid(), quantity: z.number().int().min(1).max(MAX_QTY_PER_LINE) }))
    .min(1, "Your bag is empty.")
    .max(MAX_LINES),
  couponCode: z.string().trim().toUpperCase().max(40).nullish(),
  shipping: shippingSchema,
  paymentMethod: paymentMethodSchema,
  saveAddress: z.boolean().default(false),
  /** The total the customer saw; if prices moved since, they review again instead of being charged more. */
  expectedTotal: z.number().int().nonnegative(),
});

/**
 * Places an order (guests and signed-in customers). Everything is re-priced and re-checked on the
 * server inside one transaction: prices, stock, coupon (row-locked so usage limits hold under
 * concurrency), then the customer record, order, items and first status row. Stock is deducted
 * later, when staff confirm the order.
 */
export const placeOrder = action({ access: "public", schema: placeOrderSchema }, async (input) => {
  const ip = await clientIp();
  const [byIp, byPhone] = await Promise.all([
    rateLimit("checkout-ip", ip, { limit: 10, windowSec: 600 }),
    rateLimit("checkout-phone", input.shipping.phone, { limit: 5, windowSec: 600 }),
  ]);
  if (!byIp.ok || !byPhone.ok) {
    throw new ActionError("Too many orders in a short time. Please wait a few minutes or call us to order.");
  }

  const user = await getCurrentUser();
  const s = input.shipping;

  const placed = await db.transaction(async (tx) => {
    const quote = await priceCart(tx, input.lines, input.couponCode, { lockCoupon: true });
    const bad = quote.lines.find((l) => l.problem);
    if (bad) {
      throw new ActionError(
        `${bad.name} (size ${bad.size}, ${bad.color}) ${PROBLEM_TEXT[bad.problem!]}. Please update your bag.`,
      );
    }
    if (quote.lines.length === 0) throw new ActionError("Your bag is empty.");
    if (input.couponCode && quote.couponError) throw new ActionError(quote.couponError);
    if (quote.total !== input.expectedTotal) {
      throw new ActionError("Prices or delivery changed since you opened checkout. Please review the new total.");
    }
    if (quote.coupon) await recordCouponUse(tx, quote.coupon.id);

    // CRM: one customer per phone number.
    const [customer] = await tx
      .insert(customers)
      .values({
        name: s.fullName,
        phone: s.phone,
        email: s.email,
        city: s.city,
        address: s.address,
        orderCount: 1,
        lastOrderAt: new Date(),
      })
      .onConflictDoUpdate({
        target: customers.phone,
        set: {
          email: sql`coalesce(excluded.email, ${customers.email})`,
          city: sql`excluded.city`,
          address: sql`excluded.address`,
          orderCount: sql`${customers.orderCount} + 1`,
          lastOrderAt: sql`now()`,
          updatedAt: sql`now()`,
        },
      })
      .returning({ id: customers.id });
    if (user) {
      // Link the CRM record to the account when neither is linked yet (user_id is unique).
      await tx
        .update(customers)
        .set({ userId: user.id })
        .where(
          and(
            eq(customers.id, customer.id),
            isNull(customers.userId),
            notExists(
              tx
                .select({ one: sql`1` })
                .from(customers)
                .where(eq(customers.userId, user.id)),
            ),
          ),
        );
    }

    const [order] = await tx
      .insert(orders)
      .values({
        customerId: customer.id,
        userId: user?.id ?? null,
        paymentMethod: input.paymentMethod,
        subtotal: quote.subtotal,
        discount: quote.discount,
        deliveryFee: quote.deliveryFee,
        total: quote.total,
        couponId: quote.coupon?.id ?? null,
        couponCode: quote.coupon?.code ?? null,
        shippingName: s.fullName,
        shippingPhone: s.phone,
        shippingEmail: s.email ?? user?.email ?? null,
        shippingAddress: s.address,
        shippingCity: s.city,
        shippingProvince: s.province,
        shippingPostalCode: s.postalCode,
        customerNote: s.note,
      })
      .returning({ id: orders.id, orderNumber: orders.orderNumber });

    await tx.insert(orderItems).values(
      quote.lines.map((l) => ({
        orderId: order.id,
        productId: l.productId,
        variantId: l.variantId,
        name: l.name,
        slug: l.slug,
        image: l.image,
        size: l.size,
        color: l.color,
        sku: l.sku,
        unitPrice: l.unitPrice,
        quantity: l.quantity,
        lineTotal: l.lineTotal,
      })),
    );
    await tx.insert(orderStatusHistory).values({ orderId: order.id, status: "pending", note: "Order placed" });

    if (user) {
      const [cart] = await tx.select({ id: carts.id }).from(carts).where(eq(carts.userId, user.id));
      if (cart) await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
      await tx.update(carts).set({ couponCode: null }).where(eq(carts.userId, user.id));

      if (input.saveAddress) {
        const existing = await tx
          .select({ id: addresses.id, address: addresses.address, city: addresses.city })
          .from(addresses)
          .where(eq(addresses.userId, user.id));
        const same = existing.find(
          (a) => a.address.toLowerCase() === s.address.toLowerCase() && a.city.toLowerCase() === s.city.toLowerCase(),
        );
        if (!same) {
          await tx.insert(addresses).values({
            userId: user.id,
            label: existing.length ? "Address" : "Home",
            fullName: s.fullName,
            phone: s.phone,
            address: s.address,
            city: s.city,
            province: s.province,
            postalCode: s.postalCode,
            isDefault: existing.length === 0,
          });
        }
      }
    }
    return { ...order, quote };
  });

  const token = orderAccessToken(placed.orderNumber);
  const email = s.email ?? user?.email ?? null;
  if (email) {
    // After the response: the customer sees the thank-you page without waiting for the email.
    after(async () => {
      await sendEmail({
        to: email,
        ...orderConfirmationEmail({
          orderNumber: placed.orderNumber,
          name: s.fullName,
          phone: s.phone,
          address: s.address,
          city: s.city,
          province: s.province,
          paymentMethod: input.paymentMethod,
          items: placed.quote.lines,
          subtotal: placed.quote.subtotal,
          discount: placed.quote.discount,
          deliveryFee: placed.quote.deliveryFee,
          total: placed.quote.total,
          orderUrl: `${site.url}${orderReceiptPath(placed.orderNumber, token)}`,
        }),
      });
    });
  }

  return { orderNumber: placed.orderNumber, token, href: orderReceiptPath(placed.orderNumber, token) };
});
