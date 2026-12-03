"use client";

import { useState } from "react";
import { Loader2, Tag } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCart } from "@/lib/store";
import { formatPrice } from "@/lib/format";
import type { Quote } from "@/server/pricing";

/** Totals card with coupon entry; shared by the cart and checkout pages. Figures come from the server quote. */
export function OrderSummary({
  quote,
  stale,
  children,
}: {
  quote: Quote | null;
  stale: boolean;
  children?: React.ReactNode;
}) {
  const couponCode = useCart((s) => s.couponCode);
  const applyCoupon = useCart((s) => s.applyCoupon);
  const [code, setCode] = useState("");

  function apply(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!c) return;
    applyCoupon(c);
    setCode("");
  }

  const row = (label: string, value: React.ReactNode, className?: string) => (
    <div className={`flex justify-between ${className ?? ""}`}>
      <dt className={className ? undefined : "text-muted-foreground"}>{label}</dt>
      <dd>{quote ? value : <Skeleton className="h-4 w-16" />}</dd>
    </div>
  );

  return (
    <div className="rounded-[2rem] bg-card p-6 sm:p-8" aria-busy={stale}>
      <h2 className="flex items-center justify-between font-display text-xl">
        Order Summary
        {stale && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Updating totals" />}
      </h2>
      <form onSubmit={apply} className="mt-6 flex gap-2">
        <label htmlFor="promo" className="sr-only">
          Coupon code
        </label>
        <div className="relative flex-1">
          <Tag className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            id="promo"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Coupon code"
            autoCapitalize="characters"
            className="h-11 rounded-full bg-background pl-10"
          />
        </div>
        <Button type="submit" variant="outline" className="h-11 rounded-full px-5">
          Apply
        </Button>
      </form>
      {couponCode && (
        <div className="mt-3 text-sm" aria-live="polite">
          <p className="flex items-center justify-between gap-3">
            <span>
              Code <strong>{couponCode}</strong>
              {quote?.coupon && !stale ? " applied" : ""}
            </span>
            <button
              type="button"
              onClick={() => applyCoupon(null)}
              className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Remove
            </button>
          </p>
          {quote?.couponError && !stale && <p className="mt-1 text-xs text-sale">{quote.couponError}</p>}
        </div>
      )}
      <dl className="mt-6 space-y-3 border-t pt-6 text-sm tabular-nums">
        {row("Subtotal", quote && formatPrice(quote.subtotal))}
        {quote && quote.discount > 0 && row("Discount", `−${formatPrice(quote.discount)}`, "text-sale")}
        {row("Delivery", quote && (quote.deliveryFee === 0 ? "Free" : formatPrice(quote.deliveryFee)))}
        <div className="flex justify-between border-t pt-4 text-base font-semibold">
          <dt>Total</dt>
          <dd>{quote ? formatPrice(quote.total) : <Skeleton className="h-5 w-20" />}</dd>
        </div>
      </dl>
      {quote && quote.deliveryFee > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Free delivery on orders over {formatPrice(quote.freeDeliveryThreshold)}.
        </p>
      )}
      {children}
    </div>
  );
}
