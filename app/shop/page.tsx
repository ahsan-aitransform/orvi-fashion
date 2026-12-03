import type { Metadata } from "next";
import { Suspense } from "react";
import { ShopView } from "@/components/shop/shop-view";
import { ProductGridSkeleton } from "@/components/shop/product-grid-skeleton";

export const metadata: Metadata = {
  title: "Shop Shoes",
  description:
    "Shop sneakers, heels, boots, loafers, sandals and kids’ shoes at Orvi Fashion. Filter by size, colour, price and brand.",
  alternates: { canonical: "/shop" },
};

function ShopFallback() {
  return (
    <>
      <div className="bg-navy text-ivory">
        <div className="container-page py-12 lg:py-16">
          <p className="eyebrow text-gold">Shop</p>
          <p className="display-lg mt-3">All Shoes</p>
          <p className="subhead mt-2 text-ivory/80">Crafted for every step</p>
        </div>
      </div>
      <div className="container-page py-10 lg:grid lg:grid-cols-[17rem_1fr] lg:gap-10 lg:py-14">
        <div className="hidden lg:block" />
        <div className="pt-[4.25rem]">
          <ProductGridSkeleton />
        </div>
      </div>
    </>
  );
}

// The filterable view reads the URL (useSearchParams), so it streams in under Suspense while the
// skeleton ships in the prerendered shell.
export default function ShopPage() {
  return (
    <Suspense fallback={<ShopFallback />}>
      <ShopView />
    </Suspense>
  );
}
