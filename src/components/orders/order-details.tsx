import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, Circle, XCircle } from "lucide-react";
import { formatDateTime, formatPrice } from "@/lib/format";
import { formatPkPhone } from "@/lib/phone";
import {
  COURIER_LABEL,
  ORDER_FLOW,
  PAYMENT_LABEL,
  PAYMENT_STATUS_LABEL,
  STATUS_LABEL,
  type OrderStatus,
} from "@/lib/orders";
import { cn } from "@/lib/utils";
import type { CustomerOrder } from "@/server/queries/orders";

type Order = Omit<CustomerOrder, "paymentReceiptUrl">;

export function StatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-[0.7rem] font-semibold tracking-[0.14em] uppercase",
        status === "delivered" && "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
        (status === "cancelled" || status === "returned") && "bg-sale/10 text-sale",
        !["delivered", "cancelled", "returned"].includes(status) && "bg-gold-soft/40 text-gold-text",
        className,
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Progress along Pending → Delivered, with the time each step was reached (from the history table). */
export function StatusTimeline({ order }: { order: Pick<Order, "status" | "history"> }) {
  const reached = new Map<OrderStatus, Date>();
  for (const h of order.history) if (!reached.has(h.status)) reached.set(h.status, h.createdAt);
  const closed = order.status === "cancelled" || order.status === "returned";
  const currentIdx = ORDER_FLOW.indexOf(order.status);
  const steps = closed ? [...ORDER_FLOW.filter((s) => reached.has(s)), order.status] : ORDER_FLOW;

  return (
    <ol className="grid gap-0" aria-label="Order progress">
      {steps.map((s, i) => {
        const done = closed ? true : i <= currentIdx;
        const at = reached.get(s);
        const isClosedStep = closed && s === order.status;
        const Icon = isClosedStep ? XCircle : done ? CheckCircle2 : Circle;
        return (
          <li key={s} className="relative flex gap-4 pb-6 last:pb-0">
            {i < steps.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-6 left-[0.6875rem] h-[calc(100%-1.5rem)] w-px",
                  done ? "bg-gold" : "bg-border",
                )}
              />
            )}
            <Icon
              className={cn(
                "size-6 shrink-0",
                isClosedStep ? "text-sale" : done ? "text-gold-text" : "text-muted-foreground/50",
              )}
              aria-hidden
            />
            <div className={cn("text-sm", !done && "text-muted-foreground")}>
              <p className="font-medium">
                {STATUS_LABEL[s]}
                {!closed && i === currentIdx && <span className="sr-only"> (current)</span>}
              </p>
              {at && <p className="text-xs text-muted-foreground">{formatDateTime(at)}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Customer-facing order view: items, totals, delivery, payment and progress. */
export function OrderDetails({ order, className }: { order: Order; className?: string }) {
  return (
    <div className={cn("grid gap-6 lg:grid-cols-[1fr_20rem]", className)}>
      <div className="self-start rounded-[2rem] bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl">Order {order.orderNumber}</h2>
            <p className="mt-1 text-xs text-muted-foreground">Placed {formatDateTime(order.createdAt)}</p>
          </div>
          <StatusBadge status={order.status} />
        </div>
        <ul className="mt-6 divide-y border-y">
          {order.items.map((i) => (
            <li key={i.id} className="flex items-center gap-4 py-4 text-sm">
              <Image
                src={i.image ?? "/images/products/placeholder.svg"}
                alt=""
                width={64}
                height={64}
                className="size-16 rounded-xl bg-background"
              />
              <span className="flex-1">
                {i.slug ? (
                  <Link href={`/product/${i.slug}`} className="font-medium hover:text-gold-text">
                    {i.name}
                  </Link>
                ) : (
                  <span className="font-medium">{i.name}</span>
                )}
                <span className="block text-muted-foreground">
                  {i.color} · Size {i.size} · {i.quantity} × {formatPrice(i.unitPrice)}
                </span>
              </span>
              <span className="font-medium tabular-nums">{formatPrice(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-6 ml-auto max-w-xs space-y-2 text-sm tabular-nums">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd>{formatPrice(order.subtotal)}</dd>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-sale">
              <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
              <dd>−{formatPrice(order.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Delivery</dt>
            <dd>{order.deliveryFee === 0 ? "Free" : formatPrice(order.deliveryFee)}</dd>
          </div>
          <div className="flex justify-between border-t pt-3 text-base font-semibold">
            <dt>Total</dt>
            <dd>{formatPrice(order.total)}</dd>
          </div>
        </dl>
      </div>

      <div className="grid content-start gap-6">
        <section className="rounded-[2rem] bg-card p-6" aria-labelledby={`${order.id}-progress`}>
          <h3 id={`${order.id}-progress`} className="eyebrow mb-5">
            Progress
          </h3>
          <StatusTimeline order={order} />
          {order.trackingNumber && (
            <p className="mt-5 border-t pt-4 text-sm">
              Tracking: <strong>{order.trackingNumber}</strong>
              {order.courier ? ` (${COURIER_LABEL[order.courier]})` : ""}
            </p>
          )}
        </section>
        <section className="rounded-[2rem] bg-card p-6 text-sm leading-relaxed">
          <h3 className="eyebrow mb-3">Delivering to</h3>
          <p>
            {order.shippingName}
            <br />
            {order.shippingAddress}
            <br />
            {order.shippingCity}
            {order.shippingProvince ? `, ${order.shippingProvince}` : ""} {order.shippingPostalCode}
            <br />
            {formatPkPhone(order.shippingPhone)}
          </p>
          {order.customerNote && <p className="mt-3 text-muted-foreground">Note: {order.customerNote}</p>}
          <h3 className="eyebrow mt-6 mb-3">Payment</h3>
          <p>
            {PAYMENT_LABEL[order.paymentMethod]} · {PAYMENT_STATUS_LABEL[order.paymentStatus]}
          </p>
        </section>
      </div>
    </div>
  );
}
