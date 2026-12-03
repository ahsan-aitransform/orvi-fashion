import type { Metadata } from "next";
import { Suspense } from "react";
import { AlertTriangle, Boxes, Package, UserCog } from "lucide-react";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/session";
import { getOverviewCounts } from "@/server/queries/dashboard";

export const metadata: Metadata = { title: "Dashboard" };

export default function AdminDashboardPage() {
  return (
    <>
      <Suspense fallback={<Skeleton className="mb-8 h-14 w-72" />}>
        <Greeting />
      </Suspense>
      <Suspense
        fallback={
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-32 rounded-2xl" />
            ))}
          </div>
        }
      >
        <OverviewCards />
      </Suspense>
      <p className="mt-10 max-w-xl text-sm text-muted-foreground">
        Sales, orders and best sellers appear here once orders are flowing. Use the sidebar to manage the store.
      </p>
    </>
  );
}

async function Greeting() {
  const user = await getCurrentUser();
  return (
    <AdminPageHeading
      title={`Welcome, ${user?.name.split(" ")[0] ?? "there"}`}
      description="Here’s how the store looks today."
    />
  );
}

async function OverviewCards() {
  const c = await getOverviewCounts();
  const cards = [
    { label: "Products", value: c.products, note: `${c.activeProducts} live in the shop`, icon: Package },
    { label: "Pairs in stock", value: c.units.toLocaleString("en-PK"), note: "across all variants", icon: Boxes },
    {
      label: "Low stock",
      value: c.lowStock,
      note: `${c.outOfStock} sold out`,
      icon: AlertTriangle,
      warn: c.lowStock > 0,
    },
    { label: "Team", value: c.team, note: "staff and admins", icon: UserCog },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div key={card.label} className="rounded-2xl bg-card p-5 shadow-soft ring-1 ring-border">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">{card.label}</p>
            <span
              className={`grid size-9 place-items-center rounded-xl ${card.warn ? "bg-sale-soft text-sale" : "bg-gold-soft/35 text-gold-text"}`}
            >
              <card.icon className="size-4" aria-hidden />
            </span>
          </div>
          <p className="mt-3 font-display text-3xl tabular-nums">{card.value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{card.note}</p>
        </div>
      ))}
    </div>
  );
}
