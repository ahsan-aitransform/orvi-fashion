import "server-only";
import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { outer } from "@/db/outer";
import { orderItems, orders, orderStatusHistory } from "@/db/schema";
import { assertRole } from "@/lib/auth/session";
import { normalizePkPhone } from "@/lib/phone";
import { STATUS_LABEL, type OrderStatus } from "@/lib/orders";

export const ORDER_STATUSES = Object.keys(STATUS_LABEL) as OrderStatus[];

export type AdminOrderQuery = {
  q: string;
  status: OrderStatus | "all" | "open";
  page: number;
  size: number;
};

export function parseAdminOrderQuery(sp: Record<string, string | string[] | undefined>): AdminOrderQuery {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const status = one("status");
  const size = Number(one("size"));
  return {
    q: one("q").trim().slice(0, 80),
    status:
      status === "open" || (ORDER_STATUSES as string[]).includes(status)
        ? (status as AdminOrderQuery["status"])
        : "all",
    page: Math.max(1, Math.min(10_000, Math.floor(Number(one("page")) || 1))),
    size: [20, 50, 100].includes(size) ? size : 20,
  };
}

const itemCount = sql<number>`(select coalesce(sum(${orderItems.quantity}), 0) from ${orderItems} where ${orderItems.orderId} = ${outer(orders.id)})::int`;

/** Orders list: search by order number, name, phone or city; filter by status; newest first. */
export async function listAdminOrders(q: AdminOrderQuery) {
  await assertRole("staff");
  const where: SQL[] = [];
  if (q.q) {
    const term = `%${q.q.replace(/[\\%_]/g, "\\$&")}%`;
    const phone = normalizePkPhone(q.q);
    where.push(
      or(
        ilike(orders.orderNumber, term),
        ilike(orders.shippingName, term),
        ilike(orders.shippingCity, term),
        ilike(orders.trackingNumber, term),
        phone ? eq(orders.shippingPhone, phone) : ilike(orders.shippingPhone, term),
      )!,
    );
  }
  if (q.status === "open") {
    where.push(sql`${orders.status} not in ('delivered', 'cancelled', 'returned')`);
  } else if (q.status !== "all") where.push(eq(orders.status, q.status));
  const filter = where.length ? and(...where) : undefined;

  const [rows, [{ total }], counts] = await Promise.all([
    db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        name: orders.shippingName,
        phone: orders.shippingPhone,
        city: orders.shippingCity,
        total: orders.total,
        courier: orders.courier,
        trackingNumber: orders.trackingNumber,
        createdAt: orders.createdAt,
        items: itemCount,
      })
      .from(orders)
      .where(filter)
      .orderBy(desc(orders.createdAt))
      .limit(q.size)
      .offset((q.page - 1) * q.size),
    db.select({ total: count() }).from(orders).where(filter),
    db.select({ status: orders.status, n: count() }).from(orders).groupBy(orders.status),
  ]);
  const byStatus = Object.fromEntries(counts.map((c) => [c.status, c.n])) as Partial<Record<OrderStatus, number>>;
  return { rows, total, pages: Math.max(1, Math.ceil(total / q.size)), byStatus };
}

export type AdminOrderRow = Awaited<ReturnType<typeof listAdminOrders>>["rows"][number];

/** Full order for the admin detail page, with customer and status history (who changed what). */
export async function getAdminOrder(orderNumber: string) {
  await assertRole("staff");
  if (!/^ORV-\d{1,12}$/.test(orderNumber)) return null;
  const order = await db.query.orders.findFirst({
    where: eq(orders.orderNumber, orderNumber),
    with: {
      items: { orderBy: [asc(orderItems.name)] },
      history: {
        orderBy: [asc(orderStatusHistory.createdAt)],
        with: { changedByUser: { columns: { name: true } } },
      },
      customer: { columns: { id: true, name: true, phone: true, email: true, orderCount: true, totalSpent: true } },
    },
  });
  return order ?? null;
}

export type AdminOrder = NonNullable<Awaited<ReturnType<typeof getAdminOrder>>>;

/** Small counts for the sidebar badge / dashboard. */
export async function countPendingOrders() {
  await assertRole("staff");
  const [{ n }] = await db.select({ n: count() }).from(orders).where(eq(orders.status, "pending"));
  return n;
}
