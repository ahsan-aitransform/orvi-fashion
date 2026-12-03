"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { CartLine } from "@/components/product/cart-line";
import { cartCount, cartSubtotal, useCart } from "@/lib/store";
import { formatPrice } from "@/lib/format";
import { useStoreSettings } from "@/components/store-settings";
import { useHydrated } from "@/hooks/use-hydrated";

/** Slide-over cart drawer, opened from the navbar or after adding to cart. */
export function CartSheet() {
  const hydrated = useHydrated();
  const { items, isOpen, setOpen } = useCart();
  const { freeDeliveryThreshold } = useStoreSettings();
  const list = hydrated ? items : [];
  const t = { count: cartCount(list), subtotal: cartSubtotal(list) };
  const remaining = Math.max(0, freeDeliveryThreshold - t.subtotal);
  const close = () => setOpen(false);

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <SheetContent side="right" className="w-full gap-0 bg-background sm:max-w-md">
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle className="font-display text-xl font-medium">Your Bag</SheetTitle>
          <SheetDescription>
            {t.count === 0 ? "Your bag is empty." : `${t.count} ${t.count === 1 ? "item" : "items"}`}
          </SheetDescription>
        </SheetHeader>

        {list.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
            <div className="arch grid h-36 w-28 place-items-center bg-card">
              <ShoppingBag className="size-8 text-gold-text" aria-hidden />
            </div>
            <p className="subhead text-muted-foreground">Nothing here yet. Your next favourite pair is waiting.</p>
            <Button asChild className="h-11 rounded-full px-7 tracking-[0.18em] uppercase">
              <Link href="/shop" onNavigate={close}>
                Start shopping
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6">
              {remaining > 0 ? (
                <div className="mt-5 rounded-2xl bg-card p-4 text-sm">
                  You’re <strong>{formatPrice(remaining)}</strong> away from free delivery.
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background">
                    <div
                      className="h-full origin-left rounded-full bg-gold transition-transform duration-500"
                      style={{ transform: `scaleX(${1 - remaining / freeDeliveryThreshold})` }}
                    />
                  </div>
                </div>
              ) : (
                <p className="mt-5 rounded-2xl bg-card p-4 text-sm">✦ You’ve unlocked free delivery.</p>
              )}
              <ul className="divide-y">
                {list.map((item) => (
                  <CartLine key={item.lineId} item={item} onNavigate={close} />
                ))}
              </ul>
            </div>
            <SheetFooter className="gap-3 border-t bg-card/60 px-6 py-5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="text-base font-semibold tabular-nums">{formatPrice(t.subtotal)}</span>
              </div>
              <p className="text-xs text-muted-foreground">Delivery and coupon codes are calculated at checkout.</p>
              <div className="grid grid-cols-2 gap-3">
                <Button asChild variant="outline" className="h-11 rounded-full tracking-[0.15em] uppercase">
                  <Link href="/cart" onNavigate={close}>
                    View bag
                  </Link>
                </Button>
                <Button asChild className="h-11 rounded-full tracking-[0.15em] uppercase">
                  <Link href="/checkout" onNavigate={close}>
                    Checkout
                  </Link>
                </Button>
              </div>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
