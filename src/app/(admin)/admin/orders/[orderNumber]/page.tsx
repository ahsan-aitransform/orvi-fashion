import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, MessageCircle, Phone } from "lucide-react";
import { StatusBadge } from "@/components/orders/order-details";
import { OrderManage } from "@/components/admin/orders/order-manage";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime, formatPrice } from "@/lib/format";
import { PAYMENT_LABEL, PAYMENT_STATUS_LABEL, STATUS_LABEL } from "@/lib/orders";
import { formatPkPhone, whatsappLink } from "@/lib/phone";
import { getAdminOrder } from "@/server/queries/admin-orders";
import { getCustomerHistory } from "@/server/queries/admin-customers";
import { RiskNote, TagPills } from "@/components/admin/customers/customer-badges";
import { customerRisk } from "@/lib/customers";
import { emailConfigured } from "@/lib/email";

export const metadata: Metadata = { title: "Order" };

export default function AdminOrderPage({ params }: PageProps<"/admin/orders/[orderNumber]">) {
  return (
    <>
      <Link
        href="/admin/orders"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden /> Orders
      </Link>
      <Suspense fallback={<Skeleton className="h-[36rem] rounded-2xl" />}>
        <AdminOrder params={params} />
      </Suspense>
    </>
  );
}

const card = "rounded-2xl bg-card p-5 shadow-soft ring-1 ring-border sm:p-6";
const title = "mb-4 text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase";

async function AdminOrder({ params }: Pick<PageProps<"/admin/orders/[orderNumber]">, "params">) {
  const { orderNumber } = await params;
  const o = await getAdminOrder(decodeURIComponent(orderNumber));
  if (!o) notFound();
  const history = await getCustomerHistory(o.customerId);
  const risk = history ? customerRisk(history) : null;
  const waText = `Assalam o Alaikum ${o.shippingName.split(" ")[0]}, this is Orvi Fashion about your order ${o.orderNumber}.`;

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
      <div className="grid content-start gap-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl tracking-wide sm:text-3xl">{o.orderNumber}</h1>
          <StatusBadge status={o.status} />
          <span className="text-sm text-muted-foreground">Placed {formatDateTime(o.createdAt)}</span>
        </div>
        {!["delivered", "cancelled", "returned"].includes(o.status) && <RiskNote risk={risk} />}

        <section className={card}>
          <h2 className={title}>Items</h2>
          <ul className="divide-y">
            {o.items.map((i) => (
              <li key={i.id} className="flex items-center gap-4 py-3 text-sm">
                <Image
                  src={i.image ?? "/images/products/placeholder.svg"}
                  alt=""
                  width={56}
                  height={56}
                  className="size-14 rounded-lg bg-muted object-cover"
                />
                <span className="flex-1">
                  {i.productId ? (
                    <Link href={`/admin/products/${i.productId}`} className="font-medium hover:text-gold-text">
                      {i.name}
                    </Link>
                  ) : (
                    <span className="font-medium">{i.name}</span>
                  )}
                  <span className="block text-muted-foreground">
                    {i.color} · Size {i.size}
                    {i.sku ? ` · ${i.sku}` : ""}
                  </span>
                  {i.storeName && (o.stockDeducted || o.posPostedAt) && (
                    <span className="mt-1 flex flex-wrap gap-1.5 text-xs">
                      <span className="rounded-full border px-2 py-0.5 text-muted-foreground">
                        {o.posPostedAt ? "Sold from" : "Held at"} {i.storeName}
                      </span>
                      {i.posInvoiceNo && (
                        <span className="rounded-full bg-gold/15 px-2 py-0.5 text-gold-text">
                          E-Footwear invoice #{i.posInvoiceNo}
                        </span>
                      )}
                    </span>
                  )}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {i.quantity} × {formatPrice(i.unitPrice)}
                </span>
                <span className="w-24 text-right font-medium tabular-nums">{formatPrice(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 ml-auto max-w-xs space-y-1.5 border-t pt-4 text-sm tabular-nums">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd>{formatPrice(o.subtotal)}</dd>
            </div>
            {o.discount > 0 && (
              <div className="flex justify-between text-sale">
                <dt>Discount {o.couponCode && `(${o.couponCode})`}</dt>
                <dd>−{formatPrice(o.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Delivery</dt>
              <dd>{o.deliveryFee === 0 ? "Free" : formatPrice(o.deliveryFee)}</dd>
            </div>
            <div className="flex justify-between text-base font-semibold">
              <dt>{o.paymentMethod === "cod" ? "Collect on delivery" : "Total"}</dt>
              <dd>{formatPrice(o.total)}</dd>
            </div>
          </dl>
        </section>

        <section className={card}>
          <h2 className={title}>History</h2>
          <ol className="grid gap-4">
            {[...o.history].reverse().map((h) => (
              <li key={h.id} className="flex gap-3 text-sm">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-gold" aria-hidden />
                <div>
                  <p className="font-medium">
                    {STATUS_LABEL[h.status]}
                    {h.note && <span className="font-normal text-muted-foreground"> — {h.note}</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(h.createdAt)} · {h.changedByUser?.name ?? "Customer"}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <div className="grid content-start gap-6">
        <OrderManage
          order={{
            id: o.id,
            orderNumber: o.orderNumber,
            status: o.status,
            courier: o.courier,
            trackingNumber: o.trackingNumber,
            internalNotes: o.internalNotes,
            hasEmail: !!o.shippingEmail,
          }}
          emailConfigured={emailConfigured()}
        />

        <section className={card}>
          <h2 className={title}>Customer</h2>
          <p className="font-medium">{o.shippingName}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {o.shippingAddress}
            <br />
            {o.shippingCity}
            {o.shippingProvince ? `, ${o.shippingProvince}` : ""} {o.shippingPostalCode}
            <br />
            {formatPkPhone(o.shippingPhone)}
            {o.shippingEmail && (
              <>
                <br />
                {o.shippingEmail}
              </>
            )}
          </p>
          {o.customerNote && <p className="mt-3 rounded-lg bg-gold-soft/30 p-3 text-sm">“{o.customerNote}”</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`tel:${o.shippingPhone}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm hover:border-gold"
            >
              <Phone className="size-4" aria-hidden /> Call
            </a>
            <a
              href={whatsappLink(o.shippingPhone, waText)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm hover:border-gold"
            >
              <MessageCircle className="size-4" aria-hidden /> WhatsApp
            </a>
          </div>
          {o.customer && (
            <div className="mt-4 border-t pt-4 text-xs text-muted-foreground">
              <p>
                {o.customer.orderCount} {o.customer.orderCount === 1 ? "order" : "orders"} from this number
                {history
                  ? ` (${history.delivered} delivered, ${history.cancelled + history.returned} cancelled/returned)`
                  : ""}
                {" · "}
                {formatPrice(o.customer.totalSpent)} delivered
              </p>
              {history && <TagPills tags={history.tags} className="mt-2" />}
              <Link
                href={`/admin/customers/${o.customer.id}`}
                className="mt-2 inline-block font-medium text-foreground hover:text-gold-text"
              >
                Customer profile, notes and tags →
              </Link>
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Payment: {PAYMENT_LABEL[o.paymentMethod]} · {PAYMENT_STATUS_LABEL[o.paymentStatus]}
          </p>
        </section>
      </div>
    </div>
  );
}
