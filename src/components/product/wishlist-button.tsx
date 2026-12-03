"use client";

import { Heart } from "lucide-react";
import { toast } from "sonner";
import { useWishlist } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";

export function WishlistButton({
  productId,
  name,
  className,
}: {
  productId: string;
  name: string;
  className?: string;
}) {
  const hydrated = useHydrated();
  const active = useWishlist((s) => s.ids.includes(productId)) && hydrated;
  const toggle = useWishlist((s) => s.toggle);
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `Remove ${name} from wishlist` : `Add ${name} to wishlist`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const added = toggle(productId);
        toast(added ? "Saved to your wishlist" : "Removed from wishlist", { description: name });
      }}
      className={cn(
        "grid size-10 place-items-center rounded-full bg-background/85 text-foreground shadow-soft backdrop-blur transition-all hover:scale-110 active:scale-95",
        className,
      )}
    >
      <Heart className={cn("size-[18px] transition-colors", active && "fill-sale text-sale")} />
    </button>
  );
}
