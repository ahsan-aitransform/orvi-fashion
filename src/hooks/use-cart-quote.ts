"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { quoteCart } from "@/server/actions/cart";
import type { Quote } from "@/server/pricing";
import type { CartItem } from "@/types/product";

/**
 * Server-priced totals for the current cart (current prices and stock, coupon, delivery fee).
 * Re-quotes shortly after the cart or coupon changes; `stale` is true while a new quote is pending.
 */
export function useCartQuote(items: CartItem[], couponCode: string | null) {
  const [nonce, setNonce] = useState(0);
  const key = items.map((i) => `${i.variantId}x${i.quantity}`).join(",") + `|${couponCode ?? ""}|${nonce}`;
  const lines = useMemo(
    () => items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures exactly what matters
    [key],
  );
  const [state, setState] = useState<{ key: string; quote: Quote } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      void quoteCart({ lines, couponCode }).then((r) => {
        if (cancelled) return;
        if (r.ok) {
          setState({ key, quote: r.data });
          setError(null);
        } else setError(r.error);
      });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, lines, couponCode]);

  /** Re-price now (e.g. after checkout reported that prices changed). */
  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  return { quote: state?.quote ?? null, stale: state?.key !== key, error, refresh };
}
