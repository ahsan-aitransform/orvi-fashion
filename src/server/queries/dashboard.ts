import "server-only";
import { and, asc, count, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { customers, orderItems, orders, products, productVariants, reviews } from "@/db/schema";
import { assertRole } from "@/lib/auth/session";

export const DASHBOARD_RANGES = [7, 30, 90] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number];

export const parseRange = (v: unknown): DashboardRange => DASHBOARD_RANGES.find((r) => String(r) === v) ?? 30;

/** Orders that count as sales so far (placed and not cancelled / returned). */
const live = sql`${orders.status} not in ('cancelled', 'returned')`;
/** Pakistan calendar day of a timestamp. */
const pkDay = (col: typeof orders.createdAt) => sql<string>`to_char(${col} at time zone 'Asia/Karachi', 'YYYY-MM-DD')`;

/**
 * Everything the dashboard shows for the last `days` Pakistan days (today included). All money is paisa.
 * - sales: value of orders delivered in the range (money actually collected, COD)
 * - placed: orders placed in the range that weren't cancelled or returned
 * - perDay: value of orders placed per day (not cancelled / returned), for the chart
 */
export async function getDashboard(days: DashboardRange) {
  await assertRole("staff");
  const since = sql`(date_trunc('day', now() at time zone 'Asia/Karachi') - make_interval(days => ${days - 1})) at time zone 'Asia/Karachi'`;
  const prevSince = sql`(date_trunc('day', now() at time zone 'Asia/Karachi') - make_interval(days => ${2 * days - 1})) at time zone 'Asia/Karachi'`;

  const [[delivered], [prevDelivered], [placed], [pipeline], perDay, byStatus, top, low, recent, [extra]] =
    await Promise.all([
      db
        .select({ value: sql<number>`coalesce(sum(${orders.total}), 0)::int`, n: count() })
        .from(orders)
        .where(and(eq(orders.status, "delivered"), gte(orders.deliveredAt, since))),
      db
        .select({ value: sql<number>`coalesce(sum(${orders.total}), 0)::int` })
        .from(orders)
        .where(
          and(
            eq(orders.status, "delivered"),
            gte(orders.deliveredAt, prevSince),
            sql`${orders.deliveredAt} < ${since}`,
          ),
        ),
      db
        .select({
          n: count(),
          value: sql<number>`coalesce(sum(${orders.total}), 0)::int`,
          cancelled: sql<number>`count(*) filter (where ${orders.status} in ('cancelled', 'returned'))::int`,
          liveN: sql<number>`count(*) filter (where ${live})::int`,
          liveValue: sql<number>`coalesce(sum(${orders.total}) filter (where ${live}), 0)::int`,
        })
        .from(orders)
        .where(gte(orders.createdAt, since)),
      db
        .select({
          toConfirm: sql<number>`count(*) filter (where ${orders.status} = 'pending')::int`,
          toDispatch: sql<number>`count(*) filter (where ${orders.status} in ('confirmed', 'packed'))::int`,
          onTheWay: sql<number>`count(*) filter (where ${orders.status} in ('shipped', 'out_for_delivery'))::int`,
          codToCollect: sql<number>`coalesce(sum(${orders.total}) filter (where ${orders.status} in ('shipped', 'out_for_delivery') and ${orders.paymentStatus} <> 'paid'), 0)::int`,
        })
        .from(orders),
      db
        .select({
          day: pkDay(orders.createdAt),
          value: sql<number>`coalesce(sum(${orders.total}), 0)::int`,
          n: count(),
        })
        .from(orders)
        .where(and(gte(orders.createdAt, since), live))
        .groupBy(pkDay(orders.createdAt)),
      db
        .select({ status: orders.status, n: count() })
        .from(orders)
        .where(gte(orders.createdAt, since))
        .groupBy(orders.status),
      db
        .select({
          productId: orderItems.productId,
          name: orderItems.name,
          slug: products.slug,
          pairs: sql<number>`sum(${orderItems.quantity})::int`,
          value: sql<number>`sum(${orderItems.lineTotal})::int`,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .leftJoin(products, eq(products.id, orderItems.productId))
        .where(and(gte(orders.createdAt, since), live))
        .groupBy(orderItems.productId, orderItems.name, products.slug)
        .orderBy(desc(sql`sum(${orderItems.quantity})`), desc(sql`sum(${orderItems.lineTotal})`))
        .limit(5),
      db
        .select({
          productId: products.id,
          name: products.name,
          size: productVariants.size,
          color: productVariants.color,
          stock: productVariants.stockTotal,
        })
        .from(productVariants)
        .innerJoin(products, eq(products.id, productVariants.productId))
        .where(
          and(
            eq(products.isActive, true),
            eq(productVariants.isActive, true),
            lte(productVariants.stockTotal, productVariants.lowStockThreshold),
          ),
        )
        .orderBy(asc(productVariants.stockTotal), asc(products.name))
        .limit(8),
      db
        .select({
          orderNumber: orders.orderNumber,
          name: orders.shippingName,
          city: orders.shippingCity,
          status: orders.status,
          total: orders.total,
          createdAt: orders.createdAt,
        })
        .from(orders)
        .orderBy(desc(orders.createdAt))
        .limit(6),
      db
        .select({
          newCustomers: sql<number>`(select count(*) from ${customers} where ${customers.createdAt} >= ${since})::int`,
          pendingReviews: sql<number>`(select count(*) from ${reviews} where not ${reviews.approved})::int`,
          lowCount: sql<number>`(select count(*) from ${productVariants} v join ${products} p on p.id = v.product_id
          where p.is_active and v.is_active and v.stock_total <= v.low_stock_threshold)::int`,
        })
        .from(sql`(select 1) as one`),
    ]);

  // One entry per day, oldest first, zero-filled.
  const values = new Map(perDay.map((d) => [d.day, d]));
  const series = Array.from({ length: days }, (_, i) => {
    const d = new Date(Date.now() + 5 * 3600_000 - (days - 1 - i) * 86400_000).toISOString().slice(0, 10);
    const v = values.get(d);
    return { day: d, value: v?.value ?? 0, orders: v?.n ?? 0 };
  });

  return {
    days,
    sales: { value: delivered.value, orders: delivered.n, previous: prevDelivered.value },
    placed: {
      orders: placed.n,
      live: placed.liveN,
      cancelled: placed.cancelled,
      avg: placed.liveN ? Math.round(placed.liveValue / placed.liveN) : 0,
    },
    pipeline,
    series,
    byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s.n])) as Record<string, number>,
    top,
    low,
    recent,
    newCustomers: extra.newCustomers,
    pendingReviews: extra.pendingReviews,
    lowCount: extra.lowCount,
  };
}

export type Dashboard = Awaited<ReturnType<typeof getDashboard>>;
