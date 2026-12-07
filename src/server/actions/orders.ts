"use server";

import { and, eq, sql } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { db, type Tx } from "@/db";
import { customers, orderItems, orders, orderStatusHistory } from "@/db/schema";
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
import { action, ActionError } from "@/server/safe-action";
import { perPairDiscounts, postOrderSale, releaseOrder, reserveOrder } from "@/server/pos";
import { CATALOG_TAG } from "@/server/queries/catalog";

const statusEnum = z.enum(Object.keys(STATUS_LABEL) as [OrderStatus, ...OrderStatus[]]);
const courierEnum = z.enum(COURIERS as [Courier, ...Courier[]]);
const tracking = z
  .string()
  .trim()
  .max(60)
  .regex(/^[A-Za-z0-9-]*$/, "Tracking number: letters, numbers and dashes only.")
  .transform((v) => v.toUpperCase() || null);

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

type OrderRow = typeof orders.$inferSelect;

/** Holds the order's pairs in E-Footwear and records which store fills each line. */
async function holdStock(tx: Tx, order: OrderRow) {
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  const missing = items.find((i) => !i.variantId);
  if (missing)
    throw new ActionError(`“${missing.name}” no longer exists in E-Footwear. Cancel the order or call the customer.`);
  const holds = await reserveOrder(
    tx,
    order.orderNumber,
    items.map((i) => ({ variantId: i.variantId!, qty: i.quantity })),
  );
  const byVariant = new Map(holds.map((h) => [h.variantId, h]));
  for (const i of items) {
    const h = byVariant.get(i.variantId!);
    if (h)
      await tx.update(orderItems).set({ storeId: h.storeId, storeName: h.storeName }).where(eq(orderItems.id, i.id));
  }
  return holds;
}

/** Posts the delivered order as E-Footwear sale(s), one per store, and keeps the invoice numbers. */
async function postSale(tx: Tx, order: OrderRow) {
  await holdStock(tx, order); // no-op when already held; holds now if it never was (e.g. confirmed before step 2)
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  const discounts = perPairDiscounts(items, order.discount);
  const sales = await postOrderSale(
    tx,
    order.orderNumber,
    { name: order.shippingName, phone: order.shippingPhone.replace(/^\+92/, "0") },
    items.map((i, n) => ({
      variantId: i.variantId!,
      storeId: i.storeId!,
      qty: i.quantity,
      unitPrice: Math.round(i.unitPrice / 100),
      discount: discounts[n],
    })),
  );
  const byStore = new Map(sales.map((s) => [s.storeId, s]));
  for (const i of items) {
    const sale = byStore.get(i.storeId!);
    if (sale) {
      await tx
        .update(orderItems)
        .set({ posInvoiceId: sale.invoiceId, posInvoiceNo: sale.invoiceNo })
        .where(eq(orderItems.id, i.id));
    }
  }
  return sales;
}

/**
 * Moves an order to a new status (one transaction, order row locked):
 * - confirming holds the pairs in E-Footwear (one store per line, main store first);
 * - cancelled / returned before delivery releases them;
 * - delivered posts the sale in E-Footwear (stock, ledger, accounts), one invoice per store;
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

      // Stock is E-Footwear's: hold on confirm, release on cancel/return, sell on delivery.
      let stockDeducted = order.stockDeducted;
      let stockMoved = false;
      const notes: string[] = [];
      if (STOCK_HELD.includes(to) && to !== "delivered" && !stockDeducted) {
        const holds = await holdStock(tx, order);
        stockDeducted = true;
        stockMoved = true;
        notes.push(`Held in E-Footwear: ${[...new Set(holds.map((h) => h.storeName))].join(", ")}`);
      }
      if ((to === "cancelled" || to === "returned") && !order.posPostedAt && stockDeducted) {
        await releaseOrder(tx, order.orderNumber);
        stockDeducted = false;
        stockMoved = true;
      }
      if (to === "returned" && order.posPostedAt) {
        notes.push("Already sold in E-Footwear: record the return there");
      }
      let posPostedAt = order.posPostedAt;
      if (to === "delivered" && !posPostedAt) {
        const sales = await postSale(tx, order);
        posPostedAt = new Date();
        stockDeducted = false;
        stockMoved = true;
        notes.push(`E-Footwear sale ${sales.map((s) => `#${s.invoiceNo}`).join(", ")}`);
      }

      const now = new Date();
      await tx
        .update(orders)
        .set({
          status: to,
          courier,
          trackingNumber,
          stockDeducted,
          posPostedAt,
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
        note: [autoNote, ...notes, input.note].filter(Boolean).join(" — ") || null,
        changedBy: user!.id,
      });
      return { order: { ...order, courier, trackingNumber }, stockMoved };
    });

    // Website stock changed (held, released or sold) → product pages and "sold out" badges refresh.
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
