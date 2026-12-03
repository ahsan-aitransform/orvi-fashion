import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Check, SearchX } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shop/empty-state";
import { OrderDetails } from "@/components/orders/order-details";
import { BankTransferPanel } from "@/components/orders/bank-transfer-panel";
import { getCurrentUser } from "@/lib/auth/session";
import { getOrderForCustomer } from "@/server/queries/orders";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

export default function OrderPlacedPage({ searchParams }: PageProps<"/checkout/success">) {
  return (
    <div className="container-page py-12 lg:py-20">
      <Suspense fallback={<Skeleton className="mx-auto h-[36rem] max-w-4xl rounded-[2rem] bg-card" />}>
        <Placed searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Placed({ searchParams }: Pick<PageProps<"/checkout/success">, "searchParams">) {
  const sp = await searchParams;
  const orderNumber = typeof sp.order === "string" ? sp.order : "";
  const token = typeof sp.t === "string" ? sp.t : null;
  const user = await getCurrentUser();
  const found = await getOrderForCustomer(orderNumber, { token, userId: user?.id });

  if (!found) {
    return (
      <EmptyState
        icon={SearchX}
        title="Order not found"
        text="This order link isn’t valid. If you placed an order, call or WhatsApp us with your order number."
        cta={{ label: "Contact us", href: "/contact" }}
      />
    );
  }
  const { order, bank } = found;
  const first = order.shippingName.split(" ")[0];

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col items-center text-center">
        <span className="grid size-20 place-items-center rounded-full bg-gold text-navy shadow-gold">
          <Check className="size-9" aria-hidden />
        </span>
        <h1 className="display-md mt-8">Thank You, {first}</h1>
        <p className="subhead mt-3 text-muted-foreground">
          Your order <strong className="text-foreground">{order.orderNumber}</strong> has been placed.
        </p>
        <p className="mt-3 max-w-lg text-sm text-muted-foreground">
          {order.paymentMethod === "bank_transfer"
            ? "Transfer the total using the details below, then upload your receipt. We’ll confirm your order once the payment is verified."
            : "We’ll call you on your mobile to confirm the order before it ships."}
          {order.shippingEmail ? ` A confirmation is on its way to ${order.shippingEmail}.` : ""}
        </p>
      </div>

      {order.paymentMethod === "bank_transfer" && (
        <BankTransferPanel
          className="mt-10"
          orderNumber={order.orderNumber}
          token={token}
          total={order.total}
          bank={bank}
          paymentStatus={order.paymentStatus}
          hasReceipt={order.hasReceipt}
        />
      )}

      <OrderDetails order={order} className="mt-10" />

      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link
          href="/shop"
          className="inline-flex h-12 items-center rounded-full bg-primary px-8 text-sm font-semibold tracking-[0.18em] text-primary-foreground uppercase"
        >
          Continue shopping
        </Link>
        {user && order.userId === user.id && (
          <Link
            href="/account"
            prefetch={false}
            className="inline-flex h-12 items-center rounded-full border px-8 text-sm font-semibold tracking-[0.18em] uppercase hover:border-gold"
          >
            My orders
          </Link>
        )}
      </div>
    </div>
  );
}
