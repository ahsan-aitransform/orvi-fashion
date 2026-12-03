import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { CheckoutForm } from "@/components/shop/checkout-form";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <>
      <PageHeader eyebrow="Secure checkout" title="Checkout" subtitle="Shipping · Payment · Review" />
      <div className="container-page py-12 lg:py-16">
        <CheckoutForm />
      </div>
    </>
  );
}
