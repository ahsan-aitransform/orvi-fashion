import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderDetails } from "@/components/orders/order-details";
import { BankTransferPanel } from "@/components/orders/bank-transfer-panel";
import { requireUser } from "@/lib/auth/session";
import { getOrderForCustomer } from "@/server/queries/orders";

export const metadata: Metadata = { title: "Order details", robots: { index: false } };

export default function AccountOrderPage({ params }: PageProps<"/account/orders/[orderNumber]">) {
  return (
    <div className="container-page py-12 lg:py-16">
      <Link
        href="/account#orders"
        prefetch={false}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden /> All orders
      </Link>
      <Suspense fallback={<Skeleton className="mt-6 h-[32rem] rounded-[2rem] bg-card" />}>
        <AccountOrder params={params} />
      </Suspense>
    </div>
  );
}

async function AccountOrder({ params }: Pick<PageProps<"/account/orders/[orderNumber]">, "params">) {
  const { orderNumber } = await params;
  const user = await requireUser(`/account/orders/${orderNumber}`);
  const found = await getOrderForCustomer(decodeURIComponent(orderNumber), { userId: user.id });
  if (!found) notFound();
  const { order, bank } = found;
  const showBank =
    order.paymentMethod === "bank_transfer" &&
    order.paymentStatus !== "paid" &&
    order.status !== "cancelled" &&
    order.status !== "returned";
  return (
    <>
      {showBank && (
        <BankTransferPanel
          className="mt-6"
          orderNumber={order.orderNumber}
          token={null}
          total={order.total}
          bank={bank}
          paymentStatus={order.paymentStatus}
          hasReceipt={order.hasReceipt}
        />
      )}
      <OrderDetails order={order} className="mt-6" />
    </>
  );
}
