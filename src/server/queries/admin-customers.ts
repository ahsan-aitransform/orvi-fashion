import "server-only";
import { and, asc, count, desc, eq, ilike, isNotNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { outer } from "@/db/outer";
import { addresses, customerNotes, customers, orderItems, orders } from "@/db/schema";
import { assertRole } from "@/lib/auth/session";
import { WARNING_TAGS } from "@/lib/customers";
import { normalizePkPhone } from "@/lib/phone";

export const CUSTOMER_FILTERS = ["all", "repeat", "watch", "registered"] as const;
export type CustomerFilter = (typeof CUSTOMER_FILTERS)[number];
export const CUSTOMER_SORTS = ["recent", "spent", "orders", "name"] as const;
export type CustomerSort = (typeof CUSTOMER_SORTS)[number];

export type AdminCustomerQuery = { q: string; filter: CustomerFilter; sort: CustomerSort; page: number; size: number };

export function parseAdminCustomerQuery(sp: Record<string, string | string[] | undefined>): AdminCustomerQuery {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const size = Number(one("size"));
  return {
    q: one("q").trim().slice(0, 80),
    filter: CUSTOMER_FILTERS.find((f) => f === one("filter")) ?? "all",
    sort: CUSTOMER_SORTS.find((s) => s === one("sort")) ?? "recent",
    page: Math.max(1, Math.min(10_000, Math.floor(Number(one("page")) || 1))),
    size: [20, 50, 100].includes(size) ? size : 20,
  };
}

const ordersWith = (status: "delivered" | "cancelled" | "returned") =>
  sql<number>`(select count(*) from ${orders} where ${orders.customerId} = ${outer(customers.id)} and ${orders.status} = ${status})::int`;
const delivered = ordersWith("delivered");
const cancelled = ordersWith("cancelled");
const returned = ordersWith("returned");

/** Same rule as customerRisk() in src/lib/customers.ts, as SQL, for the "Watch" tab. */
const watchSql = sql`(
  ${customers.tags} && ${sql.raw(`array[${WARNING_TAGS.map((t) => `'${t.replace(/'/g, "''")}'`).join(", ")}]::text[]`)}
  or ${returned} >= 1 or ${cancelled} >= 2
)`;

/** Customers list (one per phone number): search name / phone / email / city, tabs, sort. */
export async function listAdminCustomers(q: AdminCustomerQuery) {
  await assertRole("staff");
  const where: SQL[] = [];
  if (q.q) {
    const term = `%${q.q.replace(/[\\%_]/g, "\\$&")}%`;
    const phone = normalizePkPhone(q.q);
    where.push(
      or(
        ilike(customers.name, term),
        ilike(customers.email, term),
        ilike(customers.city, term),
        phone ? eq(customers.phone, phone) : ilike(customers.phone, term),
        sql`exists (select 1 from unnest(${customers.tags}) t where t ilike ${term})`,
      )!,
    );
  }
  if (q.filter === "repeat") where.push(sql`${customers.orderCount} >= 2`);
  if (q.filter === "watch") where.push(watchSql);
  if (q.filter === "registered") where.push(isNotNull(customers.userId));
  const filter = where.length ? and(...where) : undefined;

  const order = {
    recent: [sql`${customers.lastOrderAt} desc nulls last`, desc(customers.createdAt)],
    spent: [desc(customers.totalSpent), desc(customers.orderCount)],
    orders: [desc(customers.orderCount), desc(customers.totalSpent)],
    name: [asc(customers.name)],
  }[q.sort];

  const [rows, [{ total }], [tabs]] = await Promise.all([
    db
      .select({
        id: customers.id,
        name: customers.name,
        phone: customers.phone,
        email: customers.email,
        city: customers.city,
        tags: customers.tags,
        orderCount: customers.orderCount,
        totalSpent: customers.totalSpent,
        lastOrderAt: customers.lastOrderAt,
        registered: sql<boolean>`${customers.userId} is not null`,
        delivered,
        cancelled,
        returned,
      })
      .from(customers)
      .where(filter)
      .orderBy(...order)
      .limit(q.size)
      .offset((q.page - 1) * q.size),
    db.select({ total: count() }).from(customers).where(filter),
    db
      .select({
        all: count(),
        repeat: sql<number>`count(*) filter (where ${customers.orderCount} >= 2)::int`,
        watch: sql<number>`count(*) filter (where ${watchSql})::int`,
        registered: sql<number>`count(*) filter (where ${customers.userId} is not null)::int`,
      })
      .from(customers),
  ]);
  return { rows, total, pages: Math.max(1, Math.ceil(total / q.size)), tabs };
}

export type AdminCustomerRow = Awaited<ReturnType<typeof listAdminCustomers>>["rows"][number];
export type CustomerTabCounts = Awaited<ReturnType<typeof listAdminCustomers>>["tabs"];

/** One customer with orders, notes, linked account and saved addresses. */
export async function getAdminCustomer(id: string) {
  await assertRole("staff");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const c = await db.query.customers.findFirst({
    where: eq(customers.id, id),
    with: {
      user: { columns: { name: true, email: true, createdAt: true } },
      notes: { orderBy: [desc(customerNotes.createdAt)], with: { author: { columns: { name: true } } } },
    },
  });
  if (!c) return null;

  const items = sql<number>`(select coalesce(sum(${orderItems.quantity}), 0) from ${orderItems} where ${orderItems.orderId} = ${outer(orders.id)})::int`;
  const [orderRows, saved] = await Promise.all([
    db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        total: orders.total,
        city: orders.shippingCity,
        address: orders.shippingAddress,
        createdAt: orders.createdAt,
        items,
      })
      .from(orders)
      .where(eq(orders.customerId, c.id))
      .orderBy(desc(orders.createdAt))
      .limit(200),
    c.userId
      ? db
          .select()
          .from(addresses)
          .where(eq(addresses.userId, c.userId))
          .orderBy(desc(addresses.isDefault), asc(addresses.createdAt))
      : Promise.resolve([]),
  ]);

  const by = (s: string) => orderRows.filter((o) => o.status === s).length;
  // Distinct delivery addresses used on orders (newest first), for guests who have no saved addresses.
  const usedAddresses = [...new Map(orderRows.map((o) => [`${o.address}|${o.city}`.toLowerCase(), o])).values()]
    .slice(0, 5)
    .map((o) => ({ address: o.address, city: o.city }));

  return {
    ...c,
    orders: orderRows,
    savedAddresses: saved,
    usedAddresses,
    history: { delivered: by("delivered"), cancelled: by("cancelled"), returned: by("returned"), tags: c.tags },
  };
}

export type AdminCustomer = NonNullable<Awaited<ReturnType<typeof getAdminCustomer>>>;

/** Order history counts for the COD warning on the order page. */
export async function getCustomerHistory(customerId: string) {
  await assertRole("staff");
  const [row] = await db
    .select({ tags: customers.tags, delivered, cancelled, returned })
    .from(customers)
    .where(eq(customers.id, customerId));
  return row ?? null;
}
