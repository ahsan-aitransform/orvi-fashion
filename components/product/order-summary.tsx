"use client";

import { useState } from "react";
import { Tag } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PROMO_CODES, cartTotals, useCart } from "@/lib/store";
import { formatPrice } from "@/lib/format";
import { site } from "@/lib/site";
import type { CartItem } from "@/types/product";

/** Totals card with promo code entry; shared by the cart and checkout pages. */
export function OrderSummary({ items, children }: { items: CartItem[]; children?: React.ReactNode }) {
  const promoCode = useCart((s) => s.promoCode);
  const applyPromo = useCart((s) => s.applyPromo);
  const [code, setCode] = useState("");
  const t = cartTotals(items, promoCode, site.freeShippingThreshold, site.shippingFee);

  function apply(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (PROMO_CODES[c]) {
      applyPromo(c);
      setCode("");
      toast.success(`Code ${c} applied`);
    } else {
      toast.error("That code isn’t valid", { description: "Try ORVI10 (demo)." });
    }
  }

  return (
    <div className="rounded-[2rem] bg-card p-6 sm:p-8">
      <h2 className="font-display text-xl">Order Summary</h2>
      <form onSubmit={apply} className="mt-6 flex gap-2">
        <label htmlFor="promo" className="sr-only">
          Promo code
        </label>
        <div className="relative flex-1">
          <Tag className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            id="promo"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Promo code"
            className="h-11 rounded-full bg-background pl-10"
          />
        </div>
        <Button type="submit" variant="outline" className="h-11 rounded-full px-5">
          Apply
        </Button>
      </form>
      {promoCode && (
        <p className="mt-3 flex items-center justify-between text-sm">
          <span>
            Code <strong>{promoCode}</strong> applied
          </span>
          <button
            type="button"
            onClick={() => applyPromo(null)}
            className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Remove
          </button>
        </p>
      )}
      <dl className="mt-6 space-y-3 border-t pt-6 text-sm tabular-nums">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd>{formatPrice(t.subtotal)}</dd>
        </div>
        {t.discount > 0 && (
          <div className="flex justify-between text-sale">
            <dt>Discount</dt>
            <dd>−{formatPrice(t.discount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Delivery</dt>
          <dd>{t.shipping === 0 ? "Free" : formatPrice(t.shipping)}</dd>
        </div>
        <div className="flex justify-between border-t pt-4 text-base font-semibold">
          <dt>Total</dt>
          <dd>{formatPrice(t.total)}</dd>
        </div>
      </dl>
      {children}
    </div>
  );
}
