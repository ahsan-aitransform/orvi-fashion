"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { db, type Tx } from "@/db";
import {
  customers,
  inventoryLogs,
  orderItems,
  orders,
  orderStatusHistory,
  products,
  productVariants,
} from "@/db/schema";
import { emailConfigured, sendEmail } from "@/lib/email";
import { orderCancelledEmail, orderDispatchedEmail } from "@/lib/email/order-update";
import {
  COURIERS,
  COURIER_LABEL,
  nextStatuses,
  STATUS_LABEL,
  STOCK_HELD,
  type Courier,
  type OrderStatus,
} from "@/lib/orders";
import { site } from "@/lib/site";
import { orderAccessToken, orderReceiptPath } from "@/server/order-token";
import { CATALOG_TAG } from "@/server/queries/catalog";
import { action, ActionError } from "@/server/safe-action";

const statusEnum = z.enum(Object.keys(STATUS_LABEL) as [OrderStatus, ...OrderStatus[]]);
const courierEnum = z.enum(COURIERS as [Courier, ...Courier[]]);
const tracking = z
  .string()
  .trim()
  .max(60)
  .regex(/^[A-Za-z0-9-]*$/, "Tracking number: letters, numbers and dashes only.")
  .transform((v) => v.toUpperCase() || null);

/** Takes the order's items out of stock (or puts them back), with an inventory log per variant. */
async function moveStock(
  tx: Tx,
  orderId: string,
  direction: "out" | "back",
  userId: string,
  reason: "order_confirmed" | "order_cancelled" | "order_returned",
) {
  const items = await tx
    .select({
      variantId: orderItems.variantId,
      productId: orderItems.productId,
      quantity: orderItems.quantity,
      name: orderItems.name,
      size: orderItems.size,
      color: orderItems.color,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));
  const live = items.filter((i): i is typeof i & { variantId: string } => !!i.variantId);
  if (!live.length) return;

  // Lock the variant rows so two confirmations can't both take the last pair.
  const rows = await tx
    .select({ id: productVariants.id, stock: productVariants.stock })
    .from(productVariants)
    .where(
      inArray(
        productVariants.id,
        live.map((i) => i.variantId),
      ),
    )
    .for("update");
  const stock = new Map(rows.map((r) => [r.id, r.stock]));

  const need = new Map<string, number>();
  for (const i of live) need.set(i.variantId, (need.get(i.variantId) ?? 0) + i.quantity);

  if (direction === "out") {
    const short = live.filter((i) => stock.has(i.variantId) && stock.get(i.variantId)! < need.get(i.variantId)!);
    if (short.length) {
      throw new ActionError(
        `Not enough stock: ${short.map((i) => `${i.name} (EU ${i.size}, ${i.color}) has ${stock.get(i.variantId)}`).join("; ")}. Update the stock or the order first.`,
      );
    }
  }

  const sign = direction === "out" ? -1 : 1;
  for (const [variantId, qty] of need) {
    if (!stock.has(variantId)) continue; // variant deleted since: nothing to move
    const after = stock.get(variantId)! + sign * qty;
    await tx
      .update(productVariants)
      .set({ stock: after, updatedAt: new Date() })
      .where(eq(productVariants.id, variantId));
    await tx
      .insert(inventoryLogs)
      .values({ variantId, change: sign * qty, stockAfter: after, reason, orderId, changedBy: userId });
  }
  for (const i of items) {
    if (!i.productId) continue;
    await tx
      .update(products)
      .set({ soldCount: sql`greatest(0, ${products.soldCount} + ${-sign * i.quantity})` })
      .where(eq(products.id, i.productId));
  }
}

type EmailOutcome = "sent" | "no_email" | "not_configured" | "failed" | null;

async function notify(
  order: { orderNumber: string; shippingName: string; shippingEmail: string | null; total: number },
  build: (base: { orderNumber: string; name: string; total: number; orderUrl: string }) => {
    subject: string;
    html: string;
    text: string;
  },
): Promise<EmailOutcome> {
  if (!order.shippingEmail) return "no_email";
  if (!emailConfigured()) return "not_configured";
  const orderUrl = `${site.url}${orderReceiptPath(order.orderNumber, orderAccessToken(order.orderNumber))}`;
  const r = await sendEmail({
    to: order.shippingEmail,
    ...build({ orderNumber: order.orderNumber, name: order.shippingName, total: order.total, orderUrl }),
  });
  return r.sent ? "sent" : "failed";
}

/**
 * Moves an order to a new status (one transaction, order row locked):
 * - entering confirmed or later from pending takes the items out of stock;
 * - cancelled / returned puts them back;
 * - shipped needs a courier and tracking number and emails the customer;
 * - delivered marks the COD payment as paid and adds the order to the customer's lifetime spend.
 * Every change is written to the status history with who made it.
 */
export const updateOrderStatus = action(
  {
    access: "staff",
    schema: z.object({
      orderId: z.uuid(),
      status: statusEnum,
      courier: courierEnum.nullish(),
      trackingNumber: tracking.nullish(),
      note: z.string().trim().max(500).optional(),
      notifyCustomer: z.boolean().default(true),
    }),
  },
  async (input, { user }) => {
    const result = await db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders).where(eq(orders.id, input.orderId)).for("update");
      if (!order) throw new ActionError("That order no longer exists.");
      const from = order.status;
      const to = input.status;
      if (!nextStatuses(from).includes(to)) {
        throw new ActionError(
          `An order that is ${STATUS_LABEL[from].toLowerCase()} can’t be moved to ${STATUS_LABEL[to].toLowerCase()}.`,
        );
      }

      const courier = input.courier ?? order.courier;
      const trackingNumber = input.trackingNumber ?? order.trackingNumber;
      if (to === "shipped" && (!courier || !trackingNumber)) {
        throw new ActionError("Choose the courier and enter the tracking number to mark the order as dispatched.");
      }

      let stockDeducted = order.stockDeducted;
      if (STOCK_HELD.includes(to) && !stockDeducted) {
        await moveStock(tx, order.id, "out", user!.id, "order_confirmed");
        stockDeducted = true;
      }
      if ((to === "cancelled" || to === "returned") && stockDeducted) {
        await moveStock(tx, order.id, "back", user!.id, to === "cancelled" ? "order_cancelled" : "order_returned");
        stockDeducted = false;
      }

      const now = new Date();
      await tx
        .update(orders)
        .set({
          status: to,
          courier,
          trackingNumber,
          stockDeducted,
          confirmedAt: order.confirmedAt ?? (STOCK_HELD.includes(to) ? now : null),
          deliveredAt: to === "delivered" ? now : order.deliveredAt,
          paymentStatus:
            to === "delivered" && order.paymentMethod === "cod"
              ? "paid"
              : to === "returned" && order.paymentStatus === "paid"
                ? "refunded"
                : order.paymentStatus,
          updatedAt: now,
        })
        .where(eq(orders.id, order.id));

      if (to === "delivered") {
        await tx
          .update(customers)
          .set({ totalSpent: sql`${customers.totalSpent} + ${order.total}` })
          .where(eq(customers.id, order.customerId));
      }
      if (to === "returned" && from === "delivered") {
        await tx
          .update(customers)
          .set({ totalSpent: sql`greatest(0, ${customers.totalSpent} - ${order.total})` })
          .where(eq(customers.id, order.customerId));
      }

      const autoNote = to === "shipped" ? `${COURIER_LABEL[courier!]} · ${trackingNumber}` : undefined;
      await tx.insert(orderStatusHistory).values({
        orderId: order.id,
        status: to,
        note: [autoNote, input.note].filter(Boolean).join(" — ") || null,
        changedBy: user!.id,
      });
      return { order: { ...order, courier, trackingNumber }, stockMoved: stockDeducted !== order.stockDeducted };
    });

    // Stock changed → product pages and "sold out" badges must refresh.
    if (result.stockMoved) updateTag(CATALOG_TAG);

    let email: EmailOutcome = null;
    if (input.notifyCustomer && input.status === "shipped") {
      const o = result.order;
      email = await notify(o, (base) =>
        orderDispatchedEmail({ ...base, courier: o.courier!, trackingNumber: o.trackingNumber!, note: input.note }),
      );
    }
    if (input.notifyCustomer && input.status === "cancelled") {
      email = await notify(result.order, (base) => orderCancelledEmail({ ...base, note: input.note }));
    }
    refresh();
    return { status: input.status, email };
  },
);

/** Edit courier / tracking without changing the status (e.g. a typo), optionally re-sending the email. */
export const saveOrderTracking = action(
  {
    access: "staff",
    schema: z.object({
      orderId: z.uuid(),
      courier: courierEnum.nullable(),
      trackingNumber: tracking,
      resendEmail: z.boolean().default(false),
    }),
  },
  async ({ orderId, courier, trackingNumber, resendEmail }, { user }) => {
    const [order] = await db
      .update(orders)
      .set({ courier, trackingNumber, updatedAt: new Date() })
      .where(eq(orders.id, orderId))
      .returning();
    if (!order) throw new ActionError("That order no longer exists.");
    await db.insert(orderStatusHistory).values({
      orderId,
      status: order.status,
      note: `Tracking updated: ${courier ? COURIER_LABEL[courier] : "no courier"} · ${trackingNumber ?? "—"}`,
      changedBy: user!.id,
    });
    let email: EmailOutcome = null;
    if (resendEmail && courier && trackingNumber && ["shipped", "out_for_delivery"].includes(order.status)) {
      email = await notify(order, (base) => orderDispatchedEmail({ ...base, courier, trackingNumber }));
    }
    refresh();
    return { email };
  },
);

export const saveInternalNotes = action(
  { access: "staff", schema: z.object({ orderId: z.uuid(), notes: z.string().trim().max(4000) }) },
  async ({ orderId, notes }) => {
    const [row] = await db
      .update(orders)
      .set({ internalNotes: notes || null, updatedAt: new Date() })
      .where(and(eq(orders.id, orderId)))
      .returning({ id: orders.id });
    if (!row) throw new ActionError("That order no longer exists.");
    refresh();
  },
);
