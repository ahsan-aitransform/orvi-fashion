"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Star, Truck } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/types/product";
import { Button } from "@/components/ui/button";
import { ProductGallery } from "./product-gallery";
import { ProductBadges, Price } from "./product-card";
import { QuantityStepper } from "./cart-line";
import { SizeGuideDialog } from "./size-guide-dialog";
import { WishlistButton } from "./wishlist-button";
import { useCart } from "@/lib/store";
import { flyToCart } from "@/lib/fly-to-cart";
import { formatPrice } from "@/lib/format";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

export function ProductDetail({ product }: { product: Product }) {
  const router = useRouter();
  const add = useCart((s) => s.add);
  const imageRef = useRef<HTMLDivElement>(null);
  // Unique ids/names: Next.js keeps recently visited pages mounted (hidden), so two product pages can coexist.
  const uid = useId();
  const [color, setColor] = useState(product.colors[0].name);
  const [size, setSize] = useState<number | null>(null);
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);

  function addToBag(buyNow = false) {
    if (size === null) {
      setSizeError(true);
      document.getElementById(`${uid}-size-group`)?.focus();
      return false;
    }
    add({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images[0],
      price: product.price,
      size,
      color,
      quantity: qty,
    });
    if (buyNow) {
      router.push("/checkout");
    } else {
      flyToCart(imageRef.current);
      toast.success("Added to your bag", {
        description: `${product.name} · ${color} · EU ${size}`,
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
          <span className="text-muted-foreground">
            {product.rating.toFixed(1)} · {product.reviewCount} reviews
          </span>
        </div>
        <Price product={product} className="mt-6 text-2xl" />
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
                  onChange={() => setColor(c.name)}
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
            <legend className="eyebrow">Size (EU)</legend>
            <SizeGuideDialog isKids={product.category === "kids"} />
          </div>
          <div
            id={`${uid}-size-group`}
            tabIndex={-1}
            className="mt-3 grid grid-cols-4 gap-2 outline-none sm:grid-cols-6"
          >
            {product.sizes.map((s) => (
              <label key={s} className="cursor-pointer">
                <input
                  type="radio"
                  name={`${uid}-size`}
                  value={s}
                  checked={size === s}
                  onChange={() => {
                    setSize(s);
                    setSizeError(false);
                  }}
                  className="peer sr-only"
                />
                <span className="grid h-12 place-items-center rounded-xl border bg-background text-sm font-medium transition-all peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring hover:border-foreground">
                  {s}
                </span>
              </label>
            ))}
          </div>
          <p id={`${uid}-size-error`} role="alert" className="mt-2 min-h-5 text-sm text-sale">
            {sizeError ? "Please choose a size." : ""}
          </p>
        </fieldset>

        {/* Quantity + actions */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <QuantityStepper
            value={qty}
            onChange={(n) => setQty(Math.max(1, Math.min(10, n)))}
            label={product.name}
            className="h-14 px-1"
          />
          <Button
            onClick={() => addToBag()}
            className="h-14 flex-1 rounded-full text-sm tracking-[0.2em] uppercase shadow-soft transition-transform hover:-translate-y-0.5"
          >
            Add to bag · {formatPrice(product.price * qty)}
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
          Free delivery on orders over {formatPrice(site.freeShippingThreshold)} · Pick up in store at{" "}
          {site.address.street}, {site.address.city}
        </p>
      </div>
    </div>
  );
}
