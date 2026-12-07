"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { MapPin, Star } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/types/product";
import { TiltCard } from "@/components/effects/tilt-card";
import { WishlistButton } from "./wishlist-button";
import { useCart } from "@/lib/store";
import { flyToCart } from "@/lib/fly-to-cart";
import { discountPercent, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ProductBadges({ product, className }: { product: Product; className?: string }) {
  const off = discountPercent(product.price, product.compareAtPrice);
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {off > 0 && (
        <span className="rounded-full bg-ribbon px-2.5 py-1 text-[0.65rem] font-semibold tracking-[0.12em] text-ivory uppercase">
          −{off}%
        </span>
      )}
      {product.isNew && (
        <span className="rounded-full bg-navy px-2.5 py-1 text-[0.65rem] font-semibold tracking-[0.12em] text-ivory uppercase">
          New
        </span>
      )}
      {product.isBestSeller && (
        <span className="rounded-full bg-gold px-2.5 py-1 text-[0.65rem] font-semibold tracking-[0.12em] text-navy uppercase">
          Best seller
        </span>
      )}
    </div>
  );
}

export function Price({ product, className }: { product: Product; className?: string }) {
  return (
    <p className={cn("flex items-baseline gap-2 tabular-nums", className)}>
      <span className={cn("font-semibold", product.compareAtPrice && "text-sale")}>{formatPrice(product.price)}</span>
      {product.compareAtPrice && (
        <s className="text-sm text-muted-foreground">
          <span className="sr-only">Was </span>
          {formatPrice(product.compareAtPrice)}
        </s>
      )}
    </p>
  );
}

/** Which E-Footwear stores have the product (or the chosen size) in stock. */
export function StorePills({ stores, max = 2, className }: { stores: string[]; max?: number; className?: string }) {
  if (!stores.length) return null;
  const shown = stores.slice(0, max);
  const more = stores.length - shown.length;
  return (
    <ul className={cn("flex flex-wrap gap-1", className)} aria-label="In stock at">
      {shown.map((name) => (
        <li
          key={name}
          className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[0.65rem] font-medium text-muted-foreground"
        >
          <MapPin className="size-3" aria-hidden />
          {name}
        </li>
      ))}
      {more > 0 && (
        <li
          className="inline-flex items-center rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[0.65rem] font-medium text-muted-foreground"
          title={stores.slice(max).join(", ")}
        >
          +{more} more
        </li>
      )}
    </ul>
  );
}

interface ProductCardProps {
  product: Product;
  layout?: "grid" | "list";
  priority?: boolean;
  index?: number;
}

export function ProductCard({ product, layout = "grid", priority, index = 0 }: ProductCardProps) {
  const imgRef = useRef<HTMLAnchorElement>(null);
  const add = useCart((s) => s.add);

  // Quick add uses the default (first) colour.
  const defaultColor = product.colors[0]?.name;
  const variantFor = (size: string) =>
    product.variants.find((v) => v.size === size && v.color === defaultColor && v.stock > 0);

  function quickAdd(size: string) {
    const variant = variantFor(size);
    if (!variant) return;
    add({
      variantId: variant.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images[0],
      price: variant.price,
      size,
      color: variant.color,
    });
    flyToCart(imgRef.current);
    toast.success("Added to your bag", { description: `${product.name} · Size ${size}` });
  }

  const href = `/product/${product.slug}`;

  if (layout === "list") {
    return (
      <article className="group relative flex gap-5 rounded-3xl bg-card p-3 shadow-soft transition-shadow hover:shadow-lift sm:gap-8 sm:p-4">
        <div className="relative aspect-square w-32 shrink-0 overflow-hidden rounded-2xl sm:w-52">
          <Image
            src={product.images[0]}
            alt={product.name}
            fill
            sizes="208px"
            className="object-cover transition-transform duration-700 group-hover:scale-105"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col py-1 sm:py-3">
          <ProductBadges product={product} />
          <p className="eyebrow mt-3 text-gold-text">{product.brand}</p>
          <h3 className="mt-1 font-display text-lg sm:text-xl">
            <Link href={href} className="after:absolute after:inset-0">
              {product.name}
            </Link>
          </h3>
          <p className="mt-2 line-clamp-2 hidden text-sm text-muted-foreground sm:block">{product.description}</p>
          <StorePills stores={product.stores} max={3} className="mt-3" />
          <Price product={product} className="mt-auto pt-3" />
        </div>
        <WishlistButton productId={product.id} name={product.name} className="absolute top-4 right-4 z-20" />
      </article>
    );
  }

  return (
    <TiltCard className="rounded-3xl" floatDelay={(index % 4) * 0.6}>
      <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-card shadow-soft transition-shadow duration-500 hover:shadow-lift">
        {/* Image area sits above the title link's full-card overlay so the quick-add chips stay clickable;
            it carries its own (keyboard-hidden) link so clicking the photo still opens the product. */}
        <div className="relative z-10 aspect-[4/5] overflow-hidden">
          <Link ref={imgRef} href={href} tabIndex={-1} aria-hidden className="absolute inset-0">
            <Image
              src={product.images[0]}
              alt={product.name}
              fill
              priority={priority}
              sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
            />
            {/* second angle crossfades in on hover */}
            <Image
              src={product.images[1] ?? product.images[0]}
              alt=""
              fill
              sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
              className="object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-100"
            />
          </Link>
          <ProductBadges product={product} className="absolute top-3 left-3 z-10" />

          {/* Quick add: size chips slide up on hover (pointer devices) */}
          <div className="absolute inset-x-3 bottom-3 z-20 hidden translate-y-3 rounded-2xl bg-background/90 p-3 opacity-0 shadow-soft backdrop-blur transition-all duration-300 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 [@media(hover:hover)]:block">
            <p className="eyebrow mb-2 text-center text-[0.6rem] text-muted-foreground">Quick add · Size</p>
            <div className="flex flex-wrap justify-center gap-1">
              {product.sizes.map((s) => {
                const soldOut = !variantFor(s);
                return (
                  <button
                    key={s}
                    type="button"
                    disabled={soldOut}
                    onClick={() => quickAdd(s)}
                    aria-label={soldOut ? `Size ${s} sold out` : `Add ${product.name}, size ${s}, to bag`}
                    className="h-7 min-w-8 rounded-full border px-1.5 text-xs font-medium transition-colors enabled:hover:border-navy enabled:hover:bg-navy enabled:hover:text-ivory disabled:text-muted-foreground/50 disabled:line-through dark:enabled:hover:border-gold dark:enabled:hover:bg-gold dark:enabled:hover:text-navy"
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-1 p-4 sm:p-5">
          <p className="eyebrow text-[0.6rem] text-gold-text">{product.brand}</p>
          <h3 className="font-display text-base leading-snug sm:text-lg">
            <Link
              href={href}
              className="outline-none after:absolute after:inset-0 after:z-[5] after:rounded-3xl focus-visible:after:outline-2 focus-visible:after:outline-ring"
            >
              {product.name}
            </Link>
          </h3>
          <StorePills stores={product.stores} className="mt-1" />
          <div className="mt-auto flex items-end justify-between gap-2 pt-2">
            <Price product={product} />
            {product.reviewCount > 0 && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Star className="size-3.5 fill-gold text-gold" aria-hidden />
                {product.rating.toFixed(1)}
                <span className="sr-only"> out of 5 stars</span>
              </span>
            )}
          </div>
        </div>
        <WishlistButton productId={product.id} name={product.name} className="absolute top-3 right-3 z-20" />
      </article>
    </TiltCard>
  );
}
