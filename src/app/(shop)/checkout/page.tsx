import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { CheckoutForm } from "@/components/shop/checkout-form";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/session";
import { listAddresses } from "@/server/queries/addresses";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <>
      <PageHeader eyebrow="Secure checkout" title="Checkout" subtitle="Shipping · Payment · Review" />
      <div className="container-page py-12 lg:py-16">
        <Suspense fallback={<Skeleton className="h-[32rem] rounded-[2rem] bg-card" />}>
          <Checkout />
        </Suspense>
      </div>
    </>
  );
}

/** Guests check out as they are; signed-in customers get their details and saved addresses filled in. */
async function Checkout() {
  const user = await getCurrentUser();
  const addresses = user ? await listAddresses(user.id) : [];
  return (
    <CheckoutForm account={user && { name: user.name, email: user.email, phone: user.phone }} addresses={addresses} />
  );
}
