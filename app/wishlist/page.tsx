import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { WishlistView } from "@/components/shop/wishlist-view";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function WishlistPage() {
  return (
    <>
      <PageHeader eyebrow="Saved for later" title="Your Wishlist" />
      <div className="container-page py-12 lg:py-16">
        <WishlistView />
      </div>
    </>
  );
}
