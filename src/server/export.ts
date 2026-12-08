import "server-only";
import { and, asc, desc, eq, gte, inArray, lte, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { outer } from "@/db/outer";
import { customers, orderItems, orders } from "@/db/schema";
import { assertRole } from "@/lib/auth/session";
import { COURIER_LABEL, PAYMENT_LABEL, STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { formatPkPhone } from "@/lib/phone";
import { pkDayEnd, pkDayStart } from "@/lib/validation/coupon";
import { ORDER_STATUSES } from "@/server/queries/admin-orders";

const MAX_ROWS = 50_000;
const day = /^\d{4}-\d{2}-\d{2}$/;
const rs = (paisa: number) => Math.round(paisa / 100);
/** Pakistan local date-time, spreadsheet friendly: 2026-12-08 14:05 */
const pkTime = (d: Date | null) =>
  d ? new Date(d.getTime() + 5 * 3600_000).toISOString().slice(0, 16).replace("T", " ") : "";

export type ExportFilter = { from?: string; to?: string; status?: string };

/** Orders, one row per order, newest first. Dates are Pakistan days (inclusive). */
export async function exportOrdersCsvRows(f: ExportFilter) {
  await assertRole("staff");
  const where: SQL[] = [];
  if (f.from && day.test(f.from)) where.push(gte(orders.createdAt, pkDayStart(f.from)));
  if (f.to && day.test(f.to)) where.push(lte(orders.createdAt, pkDayEnd(f.to)));
  if (f.status === "open") where.push(sql`${orders.status} not in ('delivered', 'cancelled', 'returned')`);
  else if (f.status && (ORDER_STATUSES as string[]).includes(f.status))
    where.push(eq(orders.status, f.status as OrderStatus));

  const rows = await db
    .select()
    .from(orders)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(orders.createdAt))
    .limit(MAX_ROWS);
  const items = rows.length
    ? await db
        .select()
        .from(orderItems)
        .where(
          inArray(
            orderItems.orderId,
            rows.map((o) => o.id),
          ),
        )
        .orderBy(asc(orderItems.name))
    : [];
  const byOrder = Map.groupBy(items, (i) => i.orderId);

  const header = [
    "Order",
    "Placed",
    "Status",
    "Customer",
    "Phone",
    "Email",
    "Address",
    "City",
    "Province",
    "Items",
    "Pairs",
    "Subtotal (Rs)",
    "Discount (Rs)",
    "Coupon",
    "Delivery (Rs)",
    "Total (Rs)",
    "Payment",
    "Payment status",
    "Courier",
    "Tracking",
    "Delivered",
    "E-Footwear invoices",
    "Stores",
  ];
  const body = rows.map((o) => {
    const its = byOrder.get(o.id) ?? [];
    return [
      o.orderNumber,
      pkTime(o.createdAt),
      STATUS_LABEL[o.status],
      o.shippingName,
      formatPkPhone(o.shippingPhone),
      o.shippingEmail ?? "",
      o.shippingAddress,
      o.shippingCity,
      o.shippingProvince ?? "",
      its.map((i) => `${i.name} (Size ${i.size}, ${i.color}) x${i.quantity}`).join("; "),
      its.reduce((n, i) => n + i.quantity, 0),
      rs(o.subtotal),
      rs(o.discount),
      o.couponCode ?? "",
      rs(o.deliveryFee),
      rs(o.total),
      PAYMENT_LABEL[o.paymentMethod],
      o.paymentStatus,
      o.courier ? COURIER_LABEL[o.courier] : "",
      o.trackingNumber ?? "",
      pkTime(o.deliveredAt),
      [...new Set(its.filter((i) => i.posInvoiceNo).map((i) => `#${i.posInvoiceNo}`))].join(" "),
      [...new Set(its.map((i) => i.storeName).filter(Boolean))].join(", "),
    ];
  });
  return [header, ...body];
}

const count = (status: string) =>
  sql<number>`(select count(*) from ${orders} where ${orders.customerId} = ${outer(customers.id)} and ${orders.status} = ${status})::int`;

/** Customers, one row per phone number, highest spend first. */
export async function exportCustomersCsvRows() {
  await assertRole("staff");
  const rows = await db
    .select({
      name: customers.name,
      phone: customers.phone,
      email: customers.email,
      city: customers.city,
      orders: customers.orderCount,
      delivered: count("delivered"),
      cancelled: count("cancelled"),
      returned: count("returned"),
      spent: customers.totalSpent,
      lastOrderAt: customers.lastOrderAt,
      createdAt: customers.createdAt,
      tags: customers.tags,
      account: sql<boolean>`${customers.userId} is not null`,
    })
    .from(customers)
    .orderBy(desc(customers.totalSpent), desc(customers.orderCount))
    .limit(MAX_ROWS);
  const header = [
    "Name",
    "Phone",
    "Email",
    "City",
    "Orders",
    "Delivered",
    "Cancelled",
    "Returned",
    "Delivered value (Rs)",
    "Last order",
    "Customer since",
    "Tags",
    "Has account",
  ];
  return [
    header,
    ...rows.map((c) => [
      c.name,
      formatPkPhone(c.phone),
      c.email ?? "",
      c.city ?? "",
      c.orders,
      c.delivered,
      c.cancelled,
      c.returned,
      rs(c.spent),
      pkTime(c.lastOrderAt),
      pkTime(c.createdAt),
      c.tags.join(", "),
      c.account ? "Yes" : "No",
    ]),
  ];
}

export function csvResponse(csv: string, filename: string) {
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
