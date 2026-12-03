"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartItem } from "@/types/product";

type AddInput = Omit<CartItem, "lineId" | "quantity"> & { quantity?: number };

interface CartState {
  items: CartItem[];
  promoCode: string | null;
  isOpen: boolean;
  add: (item: AddInput) => void;
  setQuantity: (lineId: string, quantity: number) => void;
  remove: (lineId: string) => void;
  clear: () => void;
  applyPromo: (code: string | null) => void;
  setOpen: (open: boolean) => void;
}

const MAX_QTY = 10;

// Persist only in the browser. Node 22+ exposes a server-side `localStorage` global; never touch it,
// so one visitor's cart can never be written to (or read from) shared server storage.
// Throwing here makes createJSONStorage return undefined, which disables persistence on the server.
const browserStorage = createJSONStorage(() => {
  if (typeof window === "undefined") throw new Error("no browser storage on the server");
  return window.localStorage;
});
const lineIdOf = (i: Pick<CartItem, "productId" | "size" | "color">) => `${i.productId}:${i.size}:${i.color}`;

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      promoCode: null,
      isOpen: false,
      add: ({ quantity = 1, ...item }) =>
        set((s) => {
          const lineId = lineIdOf(item);
          const existing = s.items.find((i) => i.lineId === lineId);
          if (existing) {
            return {
              items: s.items.map((i) =>
                i.lineId === lineId ? { ...i, quantity: Math.min(MAX_QTY, i.quantity + quantity) } : i,
              ),
            };
          }
          return { items: [...s.items, { ...item, lineId, quantity: Math.min(MAX_QTY, quantity) }] };
        }),
      setQuantity: (lineId, quantity) =>
        set((s) => ({
          items: s.items.map((i) =>
            i.lineId === lineId ? { ...i, quantity: Math.max(1, Math.min(MAX_QTY, quantity)) } : i,
          ),
        })),
      remove: (lineId) => set((s) => ({ items: s.items.filter((i) => i.lineId !== lineId) })),
      clear: () => set({ items: [], promoCode: null }),
      applyPromo: (promoCode) => set({ promoCode }),
      setOpen: (isOpen) => set({ isOpen }),
    }),
    {
      name: "orvi-cart",
      storage: browserStorage,
      // The drawer's open state is UI-only and must not survive reloads.
      partialize: (s) => ({ items: s.items, promoCode: s.promoCode }),
    },
  ),
);

interface WishlistState {
  ids: string[];
  toggle: (id: string) => boolean;
  remove: (id: string) => void;
}

export const useWishlist = create<WishlistState>()(
  persist(
    (set, get) => ({
      ids: [],
      /** Returns true when the product was added. */
      toggle: (id) => {
        const has = get().ids.includes(id);
        set({ ids: has ? get().ids.filter((x) => x !== id) : [...get().ids, id] });
        return !has;
      },
      remove: (id) => set((s) => ({ ids: s.ids.filter((x) => x !== id) })),
    }),
    { name: "orvi-wishlist", storage: browserStorage },
  ),
);

/** Demo promo codes (UI only). */
export const PROMO_CODES: Record<string, number> = { ORVI10: 0.1, WELCOME15: 0.15 };

export function cartTotals(items: CartItem[], promoCode: string | null, freeShippingThreshold: number, fee: number) {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const rate = promoCode ? (PROMO_CODES[promoCode] ?? 0) : 0;
  const discount = Math.round(subtotal * rate);
  const shipping = subtotal === 0 || subtotal - discount >= freeShippingThreshold ? 0 : fee;
  return {
    subtotal,
    discount,
    shipping,
    total: subtotal - discount + shipping,
    count: items.reduce((n, i) => n + i.quantity, 0),
  };
}
