"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Star, Truck } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/types/product";
import { Button } from "@/components/ui/button";
import { ProductGallery } from "./product-gallery";
import { ProductBadges, Price, StorePills } from "./product-card";
import { QuantityStepper } from "./cart-line";
import { SizeGuideDialog } from "./size-guide-dialog";
import { WishlistButton } from "./wishlist-button";
import { useCart } from "@/lib/store";
import { flyToCart } from "@/lib/fly-to-cart";
import { formatPrice } from "@/lib/format";
import { site } from "@/lib/site";
import { useStoreSettings } from "@/components/store-settings";
import { cn } from "@/lib/utils";

export function ProductDetail({ product }: { product: Product }) {
  const router = useRouter();
  const add = useCart((s) => s.add);
  const imageRef = useRef<HTMLDivElement>(null);
  // Unique ids/names: Next.js keeps recently visited pages mounted (hidden), so two product pages can coexist.
  const uid = useId();
  const { freeDeliveryThreshold } = useStoreSettings();
  const [color, setColor] = useState(product.colors[0]?.name ?? "");
  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);

  const variantOf = (s: string, c = color) => product.variants.find((v) => v.size === s && v.color === c);
  const selected = size ? variantOf(size) : undefined;
  const stock = selected?.stock ?? 0;
  const maxQty = Math.max(1, Math.min(10, stock || 10));
  const soldOutEverywhere = product.variants.every((v) => v.stock <= 0);
  // Sizes can be priced differently in E-Footwear: show the chosen size's price.
  const unitPrice = selected?.price ?? product.price;
  const availableAt = selected ? selected.stores.map((st) => st.name) : product.stores;

  function addToBag(buyNow = false) {
    if (size === null || !selected || selected.stock <= 0) {
      setSizeError(true);
      document.getElementById(`${uid}-size-group`)?.focus();
      return false;
    }
    add({
      variantId: selected.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images[0],
      price: selected.price,
      size,
      color,
      quantity: Math.min(qty, selected.stock),
    });
    if (buyNow) {
      router.push("/checkout");
    } else {
      flyToCart(imageRef.current);
      toast.success("Added to your bag", {
        description: `${product.name} · ${color} · Size ${size}`,
        action: { label: "View bag", onClick: () => useCart.getState().setOpen(true) },
      });
    }
    return true;
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)]">
      <ProductGallery images={product.images} name={product.name} imageRef={imageRef} />

      <div className="lg:py-4">
        <ProductBadges product={product} />
        <p className="eyebrow mt-5 text-gold-text">{product.brand}</p>
        <h1 className="display-lg mt-3">{product.name}</h1>
        <div className="mt-4 flex items-center gap-3 text-sm">
          <span className="flex" role="img" aria-label={`Rated ${product.rating} out of 5`}>
            {Array.from({ length: 5 }, (_, i) => (
              <Star
                key={i}
                className={cn("size-4", i < Math.round(product.rating) ? "fill-gold text-gold" : "text-border")}
                aria-hidden
              />
            ))}
          </span>
          <a href="#reviews" className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            {product.reviewCount > 0
              ? `${product.rating.toFixed(1)} · ${product.reviewCount} ${product.reviewCount === 1 ? "review" : "reviews"}`
              : "No reviews yet"}
          </a>
        </div>
        <Price product={{ ...product, price: unitPrice }} className="mt-6 text-2xl" />
        <p className="subhead mt-6 text-muted-foreground">{product.description}</p>

        {/* Colour */}
        <fieldset className="mt-8">
          <legend className="eyebrow">
            Colour: <span className="font-sans tracking-normal text-muted-foreground normal-case">{color}</span>
          </legend>
          <div className="mt-3 flex gap-3">
            {product.colors.map((c) => (
              <label key={c.name} className="relative cursor-pointer">
                <input
                  type="radio"
                  name={`${uid}-color`}
                  value={c.name}
                  checked={color === c.name}
                  onChange={() => {
                    setColor(c.name);
                    // Keep the size only if it exists in the new colour.
                    if (size && !(variantOf(size, c.name)?.stock ?? 0)) setSize(null);
                  }}
                  className="peer sr-only"
                />
                <span
                  className="block size-10 rounded-full border-2 border-background shadow-[0_0_0_1px_var(--border)] transition-all peer-checked:shadow-[0_0_0_2px_var(--ring)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ring"
                  style={{ backgroundColor: c.hex }}
                />
                <span className="sr-only">{c.name}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* Size */}
        <fieldset className="mt-8" aria-describedby={sizeError ? `${uid}-size-error` : undefined}>
          <div className="flex items-center justify-between">
            <legend className="eyebrow">Size</legend>
            <SizeGuideDialog isKids={product.gender === "kids" || product.category === "kids"} />
          </div>
          <div
            id={`${uid}-size-group`}
            tabIndex={-1}
            className="mt-3 grid grid-cols-4 gap-2 outline-none sm:grid-cols-6"
          >
            {product.sizes.map((s) => {
              const soldOut = (variantOf(s)?.stock ?? 0) <= 0;
              return (
                <label key={s} className={soldOut ? "cursor-not-allowed" : "cursor-pointer"}>
                  <input
                    type="radio"
                    name={`${uid}-size`}
                    value={s}
                    checked={size === s}
                    disabled={soldOut}
                    onChange={() => {
                      setSize(s);
                      setSizeError(false);
                      setQty((q) => Math.min(q, Math.max(1, variantOf(s)?.stock ?? 1)));
                    }}
                    className="peer sr-only"
                  />
                  <span className="grid h-12 place-items-center rounded-xl border bg-background text-sm font-medium transition-all peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:text-muted-foreground/50 peer-disabled:line-through peer-enabled:hover:border-foreground">
                    {s}
                    {soldOut && <span className="sr-only"> (sold out)</span>}
                  </span>
                </label>
              );
            })}
          </div>
          <p id={`${uid}-size-error`} role="alert" className="mt-2 min-h-5 text-sm text-sale">
            {sizeError
              ? "Please choose a size."
              : selected && stock > 0 && stock <= 3
                ? `Only ${stock} left in this size.`
                : soldOutEverywhere
                  ? "Sold out. Check back soon."
                  : ""}
          </p>
          {availableAt.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {selected ? `Size ${size} available at` : "Available at"}
              </span>
              <StorePills stores={availableAt} max={4} />
            </div>
          )}
        </fieldset>

        {/* Quantity + actions */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <QuantityStepper
            value={qty}
            onChange={(n) => setQty(Math.max(1, Math.min(maxQty, n)))}
            label={product.name}
            className="h-14 px-1"
          />
          <Button
            onClick={() => addToBag()}
            className="h-14 flex-1 rounded-full text-sm tracking-[0.2em] uppercase shadow-soft transition-transform hover:-translate-y-0.5"
          >
            Add to bag · {formatPrice(unitPrice * qty)}
          </Button>
          <WishlistButton
            productId={product.id}
            name={product.name}
            className="size-14 border bg-background shadow-none"
          />
        </div>
        <Button
          onClick={() => addToBag(true)}
          variant="outline"
          className="mt-3 h-14 w-full rounded-full border-foreground/30 text-sm tracking-[0.2em] uppercase"
        >
          Buy now
        </Button>

        <p className="mt-6 flex items-center gap-2.5 rounded-2xl bg-card p-4 text-sm">
          <Truck className="size-5 shrink-0 text-gold-text" aria-hidden />
          Free delivery on orders over {formatPrice(freeDeliveryThreshold)} · Pick up in store at {site.address.street},{" "}
          {site.address.city}
        </p>
      </div>
    </div>
  );
}
