import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderDetails } from "@/components/orders/order-details";
import { TrackForm } from "@/components/orders/track-form";
import { site } from "@/lib/site";
import { contactDetails } from "@/lib/contact";
import { getPublicSettings } from "@/server/queries/catalog";
import { whatsappLink, normalizePkPhone } from "@/lib/phone";
import { STATUS_LABEL } from "@/lib/orders";
import { getOrderForCustomer } from "@/server/queries/orders";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Enter your order number and mobile number to see where your Orvi Fashion order is.",
  alternates: { canonical: "/track" },
};

export default function TrackPage({ searchParams }: PageProps<"/track">) {
  return (
    <>
      <PageHeader eyebrow="Orders" title="Track Your Order" subtitle="See where your order is, any time." />
      <div className="container-page py-12 lg:py-20">
        <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-md rounded-[2rem] bg-card" />}>
          <TrackContent searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

const STATUS_TEXT: Partial<Record<keyof typeof STATUS_LABEL, string>> = {
  pending: "We’ve received your order and will call you shortly to confirm it.",
  confirmed: "Your order is confirmed and we’re getting it ready.",
  packed: "Your order is packed and waiting for the courier.",
  shipped: "Your order is with the courier and on its way.",
  out_for_delivery: "Your order is out for delivery today. Please keep the cash ready.",
  delivered: "Your order has been delivered. Enjoy your new pair!",
  cancelled: "This order was cancelled.",
  returned: "This order was returned.",
};

async function TrackContent({ searchParams }: Pick<PageProps<"/track">, "searchParams">) {
  const sp = await searchParams;
  const orderNumber = typeof sp.order === "string" ? sp.order : "";
  const token = typeof sp.t === "string" ? sp.t : null;
  const found = orderNumber && token ? await getOrderForCustomer(orderNumber, { token }) : null;
  const wa = normalizePkPhone(contactDetails(await getPublicSettings()).whatsapp);

  if (!found) {
    return (
      <div className="mx-auto grid max-w-md gap-6">
        <div className="rounded-[2rem] bg-card p-6 sm:p-8">
          {orderNumber && token && (
            <p role="alert" className="mb-5 rounded-xl bg-sale/10 px-4 py-3 text-sm text-sale">
              This tracking link isn’t valid any more. Please enter your details again.
            </p>
          )}
          <TrackForm defaultOrder={orderNumber} />
        </div>
        <p className="text-center text-sm text-muted-foreground">
          Can’t find your order number?{" "}
          {wa ? (
            <a
              href={whatsappLink(wa, "Hi, I’d like to know the status of my order.")}
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              WhatsApp us
            </a>
          ) : (
            <Link href="/contact" className="font-medium text-foreground underline-offset-4 hover:underline">
              Contact us
            </Link>
          )}
          .
        </p>
      </div>
    );
  }

  const { order } = found;
  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-gold-text">{STATUS_LABEL[order.status]}</p>
          <p className="subhead mt-2 max-w-xl">{STATUS_TEXT[order.status]}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {wa && (
            <a
              href={whatsappLink(wa, `Hi, I have a question about my order ${order.orderNumber}.`)}
              className="inline-flex h-11 items-center gap-2 rounded-full border px-6 text-xs font-semibold tracking-[0.18em] uppercase hover:border-gold"
            >
              <MessageCircle className="size-4" aria-hidden /> Ask about it
            </a>
          )}
          <Link
            href="/track"
            className="inline-flex h-11 items-center rounded-full border px-6 text-xs font-semibold tracking-[0.18em] uppercase hover:border-gold"
          >
            Track another order
          </Link>
        </div>
      </div>
      <OrderDetails order={order} />
    </div>
  );
}
