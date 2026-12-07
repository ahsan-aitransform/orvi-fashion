import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, Mail, MessageCircle, Phone } from "lucide-react";
import { StatusBadge } from "@/components/orders/order-details";
import { RiskNote, TagPills } from "@/components/admin/customers/customer-badges";
import { CustomerNotes, CustomerTags } from "@/components/admin/customers/customer-crm";
import { Skeleton } from "@/components/ui/skeleton";
import { isAdmin } from "@/lib/auth/roles";
import { requireStaffPage } from "@/lib/auth/session";
import { customerRisk } from "@/lib/customers";
import { formatDate, formatDateTime, formatPrice } from "@/lib/format";
import { formatPkPhone, whatsappLink } from "@/lib/phone";
import { getAdminCustomer } from "@/server/queries/admin-customers";

export const metadata: Metadata = { title: "Customer" };

const card = "rounded-2xl bg-card p-5 shadow-soft ring-1 ring-border sm:p-6";
const title = "mb-4 text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase";
const button = "inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm hover:border-gold";

export default function AdminCustomerPage({ params }: PageProps<"/admin/customers/[id]">) {
  return (
    <>
      <Link
        href="/admin/customers"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden /> Customers
      </Link>
      <Suspense fallback={<Skeleton className="h-[36rem] rounded-2xl" />}>
        <CustomerContent params={params} />
      </Suspense>
    </>
  );
}

async function CustomerContent({ params }: Pick<PageProps<"/admin/customers/[id]">, "params">) {
  const { id } = await params;
  const [user, c] = await Promise.all([requireStaffPage(`/admin/customers/${id}`), getAdminCustomer(id)]);
  if (!c) notFound();
  const risk = customerRisk(c.history);
  const open = c.orders.filter((o) => !["delivered", "cancelled", "returned"].includes(o.status)).length;
  const avg = c.history.delivered ? Math.round(c.totalSpent / c.history.delivered) : 0;
  const stats = [
    { label: "Orders", value: String(c.orderCount) },
    { label: "Delivered", value: String(c.history.delivered) },
    { label: "Cancelled / returned", value: `${c.history.cancelled} / ${c.history.returned}` },
    { label: "Delivered value", value: formatPrice(c.totalSpent) },
    { label: "Average order", value: avg ? formatPrice(avg) : "–" },
    { label: "In progress", value: String(open) },
  ];
  const waText = `Assalam o Alaikum ${c.name.split(" ")[0]}, this is Orvi Fashion.`;

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
      <div className="grid content-start gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl tracking-wide sm:text-3xl">{c.name}</h1>
            <TagPills tags={c.tags} />
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Customer since {formatDate(c.createdAt)}
            {c.lastOrderAt ? ` · last order ${formatDate(c.lastOrderAt)}` : ""}
          </p>
        </div>

        <RiskNote risk={risk} />

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl bg-card p-4 shadow-soft ring-1 ring-border">
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>

        <section className={card}>
          <h2 className={title}>Orders</h2>
          {c.orders.length === 0 ? (
            <p className="text-sm text-muted-foreground">No orders yet.</p>
          ) : (
            <ul className="divide-y">
              {c.orders.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm">
                  <Link href={`/admin/orders/${o.orderNumber}`} className="font-medium hover:text-gold-text">
                    {o.orderNumber}
                  </Link>
                  <StatusBadge status={o.status} />
                  <span className="flex-1 text-muted-foreground">
                    {formatDateTime(o.createdAt)} · {o.items} {o.items === 1 ? "item" : "items"} · {o.city}
                  </span>
                  <span className="font-medium tabular-nums">{formatPrice(o.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <CustomerNotes customerId={c.id} notes={c.notes} currentUserId={user.id} canDeleteAny={isAdmin(user.role)} />
      </div>

      <div className="grid content-start gap-6">
        <section className={card}>
          <h2 className={title}>Contact</h2>
          <p className="text-sm leading-relaxed">
            {formatPkPhone(c.phone)}
            {c.email && (
              <>
                <br />
                <span className="text-muted-foreground">{c.email}</span>
              </>
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={`tel:${c.phone}`} className={button}>
              <Phone className="size-4" aria-hidden /> Call
            </a>
            <a href={whatsappLink(c.phone, waText)} target="_blank" rel="noreferrer" className={button}>
              <MessageCircle className="size-4" aria-hidden /> WhatsApp
            </a>
            {c.email && (
              <a href={`mailto:${c.email}`} className={button}>
                <Mail className="size-4" aria-hidden /> Email
              </a>
            )}
          </div>
          <p className="mt-4 border-t pt-4 text-xs text-muted-foreground">
            {c.user
              ? `Has an account: ${c.user.email} (since ${formatDate(c.user.createdAt)})`
              : "Guest: orders without an account."}
          </p>
        </section>

        <CustomerTags customerId={c.id} tags={c.tags} />

        <section className={card}>
          <h2 className={title}>Addresses</h2>
          {c.savedAddresses.length > 0 ? (
            <ul className="grid gap-3 text-sm">
              {c.savedAddresses.map((a) => (
                <li key={a.id} className="leading-relaxed">
                  <span className="font-medium">
                    {a.label}
                    {a.isDefault ? " (default)" : ""}
                  </span>
                  <br />
                  <span className="text-muted-foreground">
                    {a.address}, {a.city}
                    {a.province ? `, ${a.province}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : c.usedAddresses.length > 0 ? (
            <ul className="grid gap-2 text-sm text-muted-foreground">
              {c.usedAddresses.map((a, i) => (
                <li key={i}>
                  {a.address}, {a.city}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">None yet.</p>
          )}
          {c.savedAddresses.length === 0 && c.usedAddresses.length > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">From their orders (most recent first).</p>
          )}
        </section>
      </div>
    </div>
  );
}
