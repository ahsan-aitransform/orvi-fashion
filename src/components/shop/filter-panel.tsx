"use client";

import { useState } from "react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ShopFilters } from "@/lib/shop-filters";
import type { ShopFacets } from "@/server/queries/catalog";

type Patch = Record<string, string | null>;

interface FilterPanelProps {
  filters: ShopFilters;
  /** Options from the database (categories, sizes, colours, brands, price ceiling). */
  facets: ShopFacets;
  update: (patch: Patch) => void;
  /** Prefix for element ids so desktop and mobile panels don't collide. */
  idPrefix: string;
}

const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
const join = (arr: string[]) => (arr.length ? arr.join(",") : null);

export function FilterPanel({ filters, facets, update, idPrefix }: FilterPanelProps) {
  const { categories, sizes: allSizes, colors: allColors, brands, maxPriceRs: maxPrice } = facets;
  // Local slider state while dragging; committed to the URL on release.
  const [price, setPrice] = useState<[number, number]>([filters.min ?? 0, filters.max ?? maxPrice]);
  const [lastSynced, setLastSynced] = useState({ min: filters.min, max: filters.max });
  if (lastSynced.min !== filters.min || lastSynced.max !== filters.max) {
    // URL changed elsewhere (e.g. "Clear all"): resync the slider during render
    setLastSynced({ min: filters.min, max: filters.max });
    setPrice([filters.min ?? 0, filters.max ?? maxPrice]);
  }

  return (
    <Accordion type="multiple" defaultValue={["category", "size", "price", "color", "brand"]} className="w-full">
      <AccordionItem value="category">
        <AccordionTrigger className="eyebrow hover:no-underline">Category</AccordionTrigger>
        <AccordionContent className="space-y-3">
          {categories.map((c) => {
            const id = `${idPrefix}-cat-${c.slug}`;
            return (
              <div key={c.slug} className="flex items-center gap-3">
                <Checkbox
                  id={id}
                  checked={filters.categories.includes(c.slug)}
                  onCheckedChange={() => update({ category: join(toggle(filters.categories, c.slug)) })}
                />
                <label htmlFor={id} className="cursor-pointer text-sm">
                  {c.name}
                </label>
              </div>
            );
          })}
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="size">
        <AccordionTrigger className="eyebrow hover:no-underline">Size (EU)</AccordionTrigger>
        <AccordionContent>
          <div className="grid grid-cols-5 gap-2">
            {allSizes.map((s) => {
              const active = filters.sizes.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={active}
                  onClick={() => update({ size: join(toggle(filters.sizes, s)) })}
                  className={cn(
                    "h-10 rounded-xl border text-sm transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background hover:border-foreground",
                  )}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="price">
        <AccordionTrigger className="eyebrow hover:no-underline">Price</AccordionTrigger>
        <AccordionContent className="px-1 pt-2">
          <Slider
            min={0}
            max={maxPrice}
            step={500}
            value={price}
            onValueChange={(v) => setPrice([v[0], v[1]])}
            onValueCommit={(v) =>
              update({ min: v[0] > 0 ? String(v[0]) : null, max: v[1] < maxPrice ? String(v[1]) : null })
            }
            aria-label="Price range"
          />
          <div className="mt-4 flex justify-between text-sm text-muted-foreground tabular-nums">
            <span>{formatPrice(price[0] * 100)}</span>
            <span>{formatPrice(price[1] * 100)}</span>
          </div>
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="color">
        <AccordionTrigger className="eyebrow hover:no-underline">Colour</AccordionTrigger>
        <AccordionContent>
          <div className="flex flex-wrap gap-2.5">
            {allColors.map((c) => {
              const active = filters.colors.includes(c.name);
              return (
                <button
                  key={c.name}
                  type="button"
                  aria-pressed={active}
                  aria-label={c.name}
                  title={c.name}
                  onClick={() => update({ color: join(toggle(filters.colors, c.name)) })}
                  className={cn(
                    "size-8 rounded-full border-2 border-background shadow-[0_0_0_1px_var(--border)] transition-transform hover:scale-110",
                    active && "shadow-[0_0_0_2px_var(--ring)]",
                  )}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="brand">
        <AccordionTrigger className="eyebrow hover:no-underline">Brand</AccordionTrigger>
        <AccordionContent className="space-y-3">
          {brands.map((b) => {
            const id = `${idPrefix}-brand-${b.replace(/\s/g, "-")}`;
            return (
              <div key={b} className="flex items-center gap-3">
                <Checkbox
                  id={id}
                  checked={filters.brands.includes(b)}
                  onCheckedChange={() => update({ brand: join(toggle(filters.brands, b)) })}
                />
                <label htmlFor={id} className="cursor-pointer text-sm">
                  {b}
                </label>
              </div>
            );
          })}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
