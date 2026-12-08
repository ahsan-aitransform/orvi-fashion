import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Banknote, PackageCheck, ShoppingBag, Truck } from "lucide-react";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { SalesChart } from "@/components/admin/dashboard/sales-chart";
import { StatusBadge } from "@/components/orders/order-details";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/session";
import { formatDateTime, formatPrice } from "@/lib/format";
import { ORDER_FLOW, STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { DASHBOARD_RANGES, getDashboard, parseRange, type Dashboard } from "@/server/queries/dashboard";

export const metadata: Metadata = { title: "Dashboard" };

const card = "rounded-2xl bg-card p-5 shadow-soft ring-1 ring-border sm:p-6";
const title = "text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase";

export default function AdminDashboardPage({ searchParams }: PageProps<"/admin">) {
  return (
    <>
      <Suspense fallback={<Skeleton className="mb-8 h-14 w-72" />}>
        <Greeting />
      </Suspense>
      <Suspense
        fallback={
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-32 rounded-2xl" />
            ))}
          </div>
        }
      >
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Greeting() {
  const user = await getCurrentUser();
  return (
    <AdminPageHeading
      title={`Welcome, ${user?.name.split(" ")[0] ?? "there"}`}
      description="Here’s how the online store is doing."
    />
  );
}

async function DashboardContent({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const days = parseRange((await searchParams).range);
  const d = await getDashboard(days);
  return (
    <div className="grid gap-6">
      <RangeTabs days={days} />
      <ToDo d={d} />
      <Kpis d={d} />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <section className={card} aria-labelledby="chart-title">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="chart-title" className={title}>
              Orders placed per day
            </h2>
            <p className="text-xs text-muted-foreground">Order value, not counting cancelled or returned orders</p>
          </div>
          <SalesChart series={d.series} />
        </section>
        <StatusBreakdown d={d} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <TopProducts d={d} />
        <LowStock d={d} />
        <RecentOrders d={d} />
      </div>
    </div>
  );
}

function RangeTabs({ days }: { days: number }) {
  return (
    <nav aria-label="Period" className="flex gap-1">
      {DASHBOARD_RANGES.map((r) => (
        <Link
          key={r}
          href={r === 30 ? "/admin" : `/admin?range=${r}`}
          aria-current={days === r ? "page" : undefined}
          scroll={false}
          className={cn(
            "rounded-full px-3.5 py-1.5 text-sm transition-colors",
            days === r ? "bg-navy text-ivory" : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          Last {r} days
        </Link>
      ))}
    </nav>
  );
}

function ToDo({ d }: { d: Dashboard }) {
  const items = [
    { n: d.pipeline.toConfirm, label: "to confirm", href: "/admin/orders?status=pending", icon: ShoppingBag },
    { n: d.pipeline.toDispatch, label: "to pack & dispatch", href: "/admin/orders?status=open", icon: PackageCheck },
    { n: d.pendingReviews, label: "reviews to check", href: "/admin/reviews", icon: AlertTriangle },
  ].filter((i) => i.n > 0);
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-2" role="list" aria-label="Needs attention">
      {items.map((i) => (
        <Link
          key={i.label}
          role="listitem"
          href={i.href}
          className="inline-flex items-center gap-2 rounded-full bg-gold/15 px-4 py-2 text-sm text-gold-text transition-colors hover:bg-gold/25"
        >
          <i.icon className="size-4" aria-hidden />
          <span className="font-semibold tabular-nums">{i.n}</span> {i.label}
        </Link>
      ))}
    </div>
  );
}

function Kpis({ d }: { d: Dashboard }) {
  const change = d.sales.previous ? Math.round(((d.sales.value - d.sales.previous) / d.sales.previous) * 100) : null;
  const cancelRate = d.placed.orders ? Math.round((d.placed.cancelled / d.placed.orders) * 100) : 0;
  const tiles = [
    {
      label: "Sales (delivered)",
      value: formatPrice(d.sales.value),
      note: (
        <>
          {d.sales.orders} delivered
          {change !== null && (
            <span
              className={cn(
                "ml-1.5 inline-flex items-center",
                change >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-sale",
              )}
            >
              {change >= 0 ? (
                <ArrowUpRight className="size-3.5" aria-hidden />
              ) : (
                <ArrowDownRight className="size-3.5" aria-hidden />
              )}
              {Math.abs(change)}% vs previous {d.days} days
            </span>
          )}
        </>
      ),
      icon: Banknote,
    },
    {
      label: "Orders placed",
      value: String(d.placed.orders),
      note: `${d.placed.cancelled} cancelled or returned (${cancelRate}%)`,
      icon: ShoppingBag,
    },
    {
      label: "Average order",
      value: d.placed.avg ? formatPrice(d.placed.avg) : "–",
      note: "orders not cancelled",
      icon: PackageCheck,
    },
    {
      label: "COD to collect",
      value: formatPrice(d.pipeline.codToCollect),
      note: `${d.pipeline.onTheWay} ${d.pipeline.onTheWay === 1 ? "parcel" : "parcels"} with couriers now`,
      icon: Truck,
    },
  ];
  return (
    <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className={cn(card, "sm:p-5")}>
          <div className="flex items-center justify-between">
            <dt className={title}>{t.label}</dt>
            <span className="grid size-9 place-items-center rounded-xl bg-gold-soft/35 text-gold-text">
              <t.icon className="size-4" aria-hidden />
            </span>
          </div>
          <dd className="mt-3 font-display text-3xl tabular-nums">{t.value}</dd>
          <dd className="mt-1 text-xs text-muted-foreground">{t.note}</dd>
        </div>
      ))}
    </dl>
  );
}

function StatusBreakdown({ d }: { d: Dashboard }) {
  const statuses: OrderStatus[] = [...ORDER_FLOW, "cancelled", "returned"];
  const total = statuses.reduce((n, s) => n + (d.byStatus[s] ?? 0), 0);
  return (
    <section className={card} aria-labelledby="status-title">
      <h2 id="status-title" className={cn(title, "mb-4")}>
        Orders by status
      </h2>
      {total === 0 ? (
        <p className="text-sm text-muted-foreground">No orders in this period.</p>
      ) : (
        <ul className="grid gap-2.5 text-sm">
          {statuses.map((s) => {
            const n = d.byStatus[s] ?? 0;
            return (
              <li key={s}>
                <Link
                  href={`/admin/orders?status=${s}`}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 hover:text-gold-text"
                >
                  <span>{STATUS_LABEL[s]}</span>
                  <span className="tabular-nums">{n}</span>
                  <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <span
                      className={cn(
                        "block h-full rounded-full",
                        s === "cancelled" || s === "returned" ? "bg-muted-foreground/50" : "bg-navy dark:bg-gold",
                      )}
                      style={{ width: `${(n / total) * 100}%` }}
                    />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">
        {d.newCustomers} new {d.newCustomers === 1 ? "customer" : "customers"} in the last {d.days} days
      </p>
    </section>
  );
}

function TopProducts({ d }: { d: Dashboard }) {
  return (
    <section className={card} aria-labelledby="top-title">
      <h2 id="top-title" className={cn(title, "mb-4")}>
        Best sellers online
      </h2>
      {d.top.length === 0 ? (
        <p className="text-sm text-muted-foreground">No sales in this period yet.</p>
      ) : (
        <ol className="grid gap-3 text-sm">
          {d.top.map((p, i) => (
            <li key={`${p.productId}-${p.name}`} className="flex items-center gap-3">
              <span className="w-4 text-muted-foreground tabular-nums">{i + 1}</span>
              {p.productId ? (
                <Link href={`/admin/products/${p.productId}`} className="min-w-0 flex-1 truncate hover:text-gold-text">
                  {p.name}
                </Link>
              ) : (
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
              )}
              <span className="text-right tabular-nums">
                {p.pairs} {p.pairs === 1 ? "pair" : "pairs"}
                <span className="block text-xs text-muted-foreground">{formatPrice(p.value)}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function LowStock({ d }: { d: Dashboard }) {
  return (
    <section className={card} aria-labelledby="low-title">
      <div className="mb-4 flex items-baseline justify-between gap-2">
        <h2 id="low-title" className={title}>
          Low stock
        </h2>
        {d.lowCount > 0 && (
          <Link href="/admin/products?status=low" className="text-xs text-muted-foreground hover:text-foreground">
            All {d.lowCount} →
          </Link>
        )}
      </div>
      {d.low.length === 0 ? (
        <p className="text-sm text-muted-foreground">Every size has more than a few pairs.</p>
      ) : (
        <ul className="grid gap-2.5 text-sm">
          {d.low.map((v) => (
            <li key={`${v.productId}-${v.size}-${v.color}`} className="flex items-center gap-3">
              <Link href={`/admin/products/${v.productId}`} className="min-w-0 flex-1 truncate hover:text-gold-text">
                {v.name}
                <span className="text-muted-foreground"> · size {v.size}</span>
              </Link>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
                  v.stock === 0 ? "bg-sale/15 text-sale" : "bg-gold/20 text-gold-text",
                )}
              >
                {v.stock === 0 ? "Sold out" : `${v.stock} left`}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">All stores together. Restock in E-Footwear.</p>
    </section>
  );
}

function RecentOrders({ d }: { d: Dashboard }) {
  return (
    <section className={card} aria-labelledby="recent-title">
      <div className="mb-4 flex items-baseline justify-between gap-2">
        <h2 id="recent-title" className={title}>
          Latest orders
        </h2>
        <Link href="/admin/orders" className="text-xs text-muted-foreground hover:text-foreground">
          All orders →
        </Link>
      </div>
      {d.recent.length === 0 ? (
        <p className="text-sm text-muted-foreground">No orders yet.</p>
      ) : (
        <ul className="grid gap-3 text-sm">
          {d.recent.map((o) => (
            <li key={o.orderNumber}>
              <Link
                href={`/admin/orders/${o.orderNumber}`}
                className="grid grid-cols-[1fr_auto] gap-x-3 hover:text-gold-text"
              >
                <span className="truncate font-medium">{o.orderNumber}</span>
                <span className="tabular-nums">{formatPrice(o.total)}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {o.name} · {o.city} · {formatDateTime(o.createdAt)}
                </span>
                <StatusBadge status={o.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
