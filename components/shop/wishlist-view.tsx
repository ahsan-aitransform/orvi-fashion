"use client";

import { Heart } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductCard } from "@/components/product/product-card";
import { EmptyState } from "./empty-state";
import { products } from "@/data/products";
import { useWishlist } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";

export function WishlistView() {
  const hydrated = useHydrated();
  const ids = useWishlist((s) => s.ids);
  if (!hydrated) {
    return (
      <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="aspect-[4/6] rounded-3xl bg-card" />
        ))}
      </div>
    );
  }
  const saved = products.filter((p) => ids.includes(p.id));
  if (saved.length === 0) {
    return (
      <EmptyState icon={Heart} title="No favourites yet" text="Tap the heart on any style to save it here for later." />
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 xl:grid-cols-4">
      {saved.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} index={i} />
        </li>
      ))}
    </ul>
  );
}
