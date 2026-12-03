import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { CartView } from "@/components/shop/cart-view";

export const metadata: Metadata = { title: "Your Bag", robots: { index: false } };

export default function CartPage() {
  return (
    <>
      <PageHeader eyebrow="Shopping bag" title="Your Bag" />
      <div className="container-page py-12 lg:py-16">
        <CartView />
      </div>
    </>
  );
}
