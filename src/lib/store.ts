"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartItem } from "@/types/product";
import { clearSavedCart, saveCartLine } from "@/server/actions/cart";
import { setWishlisted } from "@/server/actions/wishlist";

/**
 * Cart and wishlist live in the browser (localStorage) for everyone. When signed in they are also
 * saved to the database: `ownerId` is the user they're synced with (see AccountSync), and every
 * change is written through. Guests' items are merged into the saved ones on login.
 */

type AddInput = Omit<CartItem, "lineId" | "quantity"> & { quantity?: number };

interface CartState {
  items: CartItem[];
  couponCode: string | null;
  isOpen: boolean;
  /** User id the cart is synced with, or null for a guest cart. */
  ownerId: string | null;
  add: (item: AddInput) => void;
  setQuantity: (lineId: string, quantity: number) => void;
  remove: (lineId: string) => void;
  clear: () => void;
  applyCoupon: (code: string | null) => void;
  setOpen: (open: boolean) => void;
  /** Take the server's cart after login. */
  adopt: (items: CartItem[], ownerId: string) => void;
  /** Signed out: forget the account's cart on this device. */
  reset: () => void;
}

export const MAX_QTY = 10;

// Persist only in the browser. Node 22+ exposes a server-side `localStorage` global; never touch it,
// so one visitor's cart can never be written to (or read from) shared server storage.
// Throwing here makes createJSONStorage return undefined, which disables persistence on the server.
const browserStorage = createJSONStorage(() => {
  if (typeof window === "undefined") throw new Error("no browser storage on the server");
  return window.localStorage;
});

function persistLine(ownerId: string | null, variantId: string, quantity: number) {
  if (!ownerId) return;
  void saveCartLine({ variantId, quantity }).then((r) => {
    if (!r.ok) console.warn("[cart] not saved:", r.error);
  });
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      couponCode: null,
      isOpen: false,
      ownerId: null,
      add: ({ quantity = 1, ...item }) => {
        const lineId = item.variantId;
        const existing = get().items.find((i) => i.lineId === lineId);
        const next = Math.min(MAX_QTY, (existing?.quantity ?? 0) + quantity);
        set((s) => ({
          items: existing
            ? s.items.map((i) => (i.lineId === lineId ? { ...i, ...item, quantity: next } : i))
            : [...s.items, { ...item, lineId, quantity: next }],
        }));
        persistLine(get().ownerId, lineId, next);
      },
      setQuantity: (lineId, quantity) => {
        const q = Math.max(1, Math.min(MAX_QTY, quantity));
        set((s) => ({ items: s.items.map((i) => (i.lineId === lineId ? { ...i, quantity: q } : i)) }));
        persistLine(get().ownerId, lineId, q);
      },
      remove: (lineId) => {
        set((s) => ({ items: s.items.filter((i) => i.lineId !== lineId) }));
        persistLine(get().ownerId, lineId, 0);
      },
      clear: () => {
        set({ items: [], couponCode: null });
        if (get().ownerId) void clearSavedCart({});
      },
      applyCoupon: (couponCode) => set({ couponCode }),
      setOpen: (isOpen) => set({ isOpen }),
      adopt: (items, ownerId) => set({ items, ownerId }),
      reset: () => set({ items: [], couponCode: null, ownerId: null }),
    }),
    {
      name: "orvi-cart-v2",
      storage: browserStorage,
      // The drawer's open state is UI-only and must not survive reloads.
      partialize: (s) => ({ items: s.items, couponCode: s.couponCode, ownerId: s.ownerId }),
    },
  ),
);

/** Estimated subtotal from the prices last seen (the drawer); checkout always re-prices on the server. */
export const cartSubtotal = (items: CartItem[]) => items.reduce((sum, i) => sum + i.price * i.quantity, 0);
export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity, 0);

interface WishlistState {
  ids: string[];
  ownerId: string | null;
  /** Returns true when the product was added. */
  toggle: (id: string) => boolean;
  remove: (id: string) => void;
  adopt: (ids: string[], ownerId: string) => void;
  reset: () => void;
}

export const useWishlist = create<WishlistState>()(
  persist(
    (set, get) => ({
      ids: [],
      ownerId: null,
      toggle: (id) => {
        const has = get().ids.includes(id);
        set({ ids: has ? get().ids.filter((x) => x !== id) : [id, ...get().ids] });
        if (get().ownerId) void setWishlisted({ productId: id, saved: !has });
        return !has;
      },
      remove: (id) => {
        set((s) => ({ ids: s.ids.filter((x) => x !== id) }));
        if (get().ownerId) void setWishlisted({ productId: id, saved: false });
      },
      adopt: (ids, ownerId) => set({ ids, ownerId }),
      reset: () => set({ ids: [], ownerId: null }),
    }),
    { name: "orvi-wishlist-v2", storage: browserStorage },
  ),
);
