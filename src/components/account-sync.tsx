"use client";

import { useEffect } from "react";
import { useSession } from "@/lib/auth/client";
import { useCart, useWishlist } from "@/lib/store";
import { mergeCart } from "@/server/actions/cart";
import { mergeWishlist } from "@/server/actions/wishlist";

/**
 * Keeps the browser's cart and wishlist in step with the signed-in account:
 * - just signed in → guest items are merged into the saved ones, and the result is adopted
 * - signed out (or another person signs in on this device) → the previous account's items are dropped
 */
export function AccountSync() {
  const { data, isPending } = useSession();
  const userId = data?.user.id ?? null;

  useEffect(() => {
    if (isPending) return;
    const cart = useCart.getState();
    const wishlist = useWishlist.getState();

    if (!userId) {
      if (cart.ownerId) cart.reset();
      if (wishlist.ownerId) wishlist.reset();
      return;
    }

    if (cart.ownerId !== userId) {
      // Only a guest cart is merged; another account's leftover cart is not.
      const guest = cart.ownerId ? [] : cart.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }));
      void mergeCart({ lines: guest }).then((r) => {
        if (r.ok) useCart.getState().adopt(r.data, userId);
      });
    }
    if (wishlist.ownerId !== userId) {
      const guest = wishlist.ownerId ? [] : wishlist.ids;
      void mergeWishlist({ ids: guest }).then((r) => {
        if (r.ok) useWishlist.getState().adopt(r.data, userId);
      });
    }
  }, [userId, isPending]);

  return null;
}
