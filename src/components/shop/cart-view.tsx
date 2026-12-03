"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CartLine } from "@/components/product/cart-line";
import { OrderSummary } from "@/components/product/order-summary";
import { EmptyState } from "./empty-state";
import { useCart } from "@/lib/store";
import { useCartQuote } from "@/hooks/use-cart-quote";
import { useHydrated } from "@/hooks/use-hydrated";

export function CartView() {
  const hydrated = useHydrated();
  const items = useCart((s) => s.items);
  const couponCode = useCart((s) => s.couponCode);
  const { quote, stale } = useCartQuote(items, couponCode);
  const priced = new Map(quote?.lines.map((l) => [l.variantId, l]));
  const blocked = quote?.lines.some((l) => l.problem) ?? false;

  if (!hydrated) {
    return (
      <div className="grid gap-10 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-36 rounded-3xl bg-card" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-[2rem] bg-card" />
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <EmptyState
        icon={ShoppingBag}
        title="Your bag is empty"
        text="Nothing here yet. Your next favourite pair is waiting."
      />
    );
  }
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_24rem] lg:gap-14">
      <ul className="divide-y border-y">
        {items.map((item) => (
          <CartLine key={item.lineId} item={item} size="lg" priced={priced.get(item.variantId)} />
        ))}
      </ul>
      <div className="lg:sticky lg:top-28 lg:self-start">
        <OrderSummary quote={quote} stale={stale}>
          {blocked ? (
            <p className="mt-6 rounded-2xl bg-sale-soft p-4 text-sm text-sale">
              Some items need your attention before checkout.
            </p>
          ) : (
            <Button asChild className="mt-6 h-13 w-full rounded-full text-sm tracking-[0.2em] uppercase">
              <Link href="/checkout">Checkout</Link>
            </Button>
          )}
          <Link
            href="/shop"
            className="mt-4 block text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Continue shopping
          </Link>
        </OrderSummary>
      </div>
    </div>
  );
}
