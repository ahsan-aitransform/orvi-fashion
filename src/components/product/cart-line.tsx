"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { CartItem } from "@/types/product";
import type { PricedLine } from "@/server/pricing";
import { useCart } from "@/lib/store";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

export function QuantityStepper({
  value,
  onChange,
  label,
  className,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={cn("inline-flex items-center rounded-full border bg-background", className)}
      role="group"
      aria-label={`Quantity for ${label}`}
    >
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label="Decrease quantity"
        className="grid size-9 place-items-center rounded-full transition-colors hover:bg-muted disabled:opacity-40"
      >
        <Minus className="size-3.5" />
      </button>
      <span className="w-8 text-center text-sm font-medium tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= 10}
        aria-label="Increase quantity"
        className="grid size-9 place-items-center rounded-full transition-colors hover:bg-muted disabled:opacity-40"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

const PROBLEM_TEXT: Record<NonNullable<PricedLine["problem"]>, (stock: number) => string> = {
  unavailable: () => "No longer available. Please remove it.",
  out_of_stock: () => "Sold out in this size. Please remove it.",
  insufficient_stock: (stock) => `Only ${stock} left. Lower the quantity to continue.`,
};

export function CartLine({
  item,
  onNavigate,
  size = "sm",
  priced,
}: {
  item: CartItem;
  onNavigate?: () => void;
  size?: "sm" | "lg";
  /** Server-priced line (cart and checkout pages): current price and stock problems. */
  priced?: PricedLine;
}) {
  const price = priced?.unitPrice ?? item.price;
  const setQuantity = useCart((s) => s.setQuantity);
  const remove = useCart((s) => s.remove);
  return (
    <li className="flex gap-4 py-5">
      <Link
        href={`/product/${item.slug}`}
        onNavigate={onNavigate}
        className="shrink-0 overflow-hidden rounded-2xl bg-card"
      >
        <Image
          src={item.image}
          alt={item.name}
          width={size === "lg" ? 128 : 88}
          height={size === "lg" ? 128 : 88}
          className={size === "lg" ? "size-28 sm:size-32" : "size-22"}
        />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              href={`/product/${item.slug}`}
              onNavigate={onNavigate}
              className="block truncate font-medium hover:underline"
            >
              {item.name}
            </Link>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {item.color} · Size {item.size}
            </p>
            {priced?.problem && (
              <p role="status" className="mt-1.5 text-xs font-medium text-sale">
                {PROBLEM_TEXT[priced.problem](priced.stock)}
              </p>
            )}
          </div>
          <p className="shrink-0 text-sm font-semibold tabular-nums">{formatPrice(price * item.quantity)}</p>
        </div>
        <div className="mt-auto flex items-center justify-between pt-3">
          <QuantityStepper value={item.quantity} onChange={(n) => setQuantity(item.lineId, n)} label={item.name} />
          <button
            type="button"
            onClick={() => remove(item.lineId)}
            aria-label={`Remove ${item.name}`}
            className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-sale"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
    </li>
  );
}
