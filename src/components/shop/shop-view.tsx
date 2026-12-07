"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, Rows3, SlidersHorizontal, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/product/product-card";
import { FilterPanel } from "./filter-panel";
import { ProductGridSkeleton } from "./product-grid-skeleton";
import { shopTitle, type ShopFilters, type SortKey } from "@/lib/shop-filters";
import type { ShopFacets } from "@/server/queries/catalog";
import type { Product } from "@/types/product";
import { cn } from "@/lib/utils";

const sortOptions: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
];

interface ShopViewProps {
  filters: ShopFilters;
  facets: ShopFacets;
  /** One page of results, filtered, sorted and paginated in SQL. */
  result: { items: Product[]; total: number; page: number; pages: number };
}

export function ShopView({ filters, facets, result }: ShopViewProps) {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [sheetOpen, setSheetOpen] = useState(false);

  const { items: visible, total, page, pages } = result;
  const categoryNames = Object.fromEntries(facets.categories.map((c) => [c.slug, c.name]));

  /** Merge a patch into the URL. Any filter change resets to page 1. */
  function update(patch: Record<string, string | null>, { keepPage = false } = {}) {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    if (!keepPage && !("page" in patch)) next.delete("page");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  const activeChips = [
    ...filters.categories.map((c) => ({
      label: categoryNames[c] ?? c,
      clear: () => update({ category: filters.categories.filter((x) => x !== c).join(",") || null }),
    })),
    ...(filters.gender ? [{ label: filters.gender, clear: () => update({ gender: null }) }] : []),
    ...(filters.flag
      ? [{ label: filters.flag === "new" ? "New" : "On sale", clear: () => update({ filter: null }) }]
      : []),
    ...(filters.q ? [{ label: `“${filters.q}”`, clear: () => update({ q: null }) }] : []),
    ...filters.sizes.map((s) => ({
      label: `Size ${s}`,
      clear: () => update({ size: filters.sizes.filter((x) => x !== s).join(",") || null }),
    })),
    ...filters.colors.map((c) => ({
      label: c,
      clear: () => update({ color: filters.colors.filter((x) => x !== c).join(",") || null }),
    })),
    ...filters.brands.map((b) => ({
      label: b,
      clear: () => update({ brand: filters.brands.filter((x) => x !== b).join(",") || null }),
    })),
    ...(filters.min !== null || filters.max !== null
      ? [{ label: "Price", clear: () => update({ min: null, max: null }) }]
      : []),
  ];
  const clearAll = () => startTransition(() => router.replace(pathname, { scroll: false }));

  return (
    <>
      <div className="bg-navy text-ivory">
        <div className="container-page py-12 lg:py-16">
          <p className="eyebrow text-gold">Shop</p>
          <h1 className="display-lg mt-3">{shopTitle(filters, categoryNames)}</h1>
          <p className="subhead mt-2 text-ivory/80">
            {total} {total === 1 ? "style" : "styles"} · crafted for every step
          </p>
        </div>
      </div>

      <div className="container-page grid gap-10 py-10 lg:grid-cols-[17rem_1fr] lg:py-14">
        <aside aria-label="Filters" className="hidden lg:block">
          <div className="sticky top-28">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg">Filters</h2>
              {activeChips.length > 0 && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-xs font-medium text-gold-text underline-offset-4 hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>
            <FilterPanel filters={filters} facets={facets} update={update} idPrefix="d" />
          </div>
        </aside>

        <section aria-label="Products">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" className="h-11 rounded-full px-5 lg:hidden">
                  <SlidersHorizontal /> Filters
                  {activeChips.length > 0 && (
                    <span className="grid size-5 place-items-center rounded-full bg-primary text-[0.65rem] text-primary-foreground">
                      {activeChips.length}
                    </span>
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[88vw] gap-0 bg-background sm:max-w-sm">
                <SheetHeader className="border-b px-6 py-5">
                  <SheetTitle className="font-display text-xl font-medium">Filters</SheetTitle>
                  <SheetDescription>{total} matching styles</SheetDescription>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto px-6">
                  <FilterPanel filters={filters} facets={facets} update={update} idPrefix="m" />
                </div>
                <div className="grid grid-cols-2 gap-3 border-t p-5">
                  <Button variant="outline" className="h-11 rounded-full" onClick={clearAll}>
                    Clear
                  </Button>
                  <Button className="h-11 rounded-full" onClick={() => setSheetOpen(false)}>
                    Show {total}
                  </Button>
                </div>
              </SheetContent>
            </Sheet>

            <p className="hidden text-sm text-muted-foreground lg:block" aria-live="polite">
              Showing {visible.length} of {total}
            </p>

            <div className="ml-auto flex items-center gap-2">
              <label htmlFor="sort" className="sr-only">
                Sort by
              </label>
              <Select value={filters.sort} onValueChange={(v) => update({ sort: v === "featured" ? null : v })}>
                <SelectTrigger id="sort" className="h-11! w-48 rounded-full bg-background px-4">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sortOptions.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex rounded-full border bg-background p-1" role="group" aria-label="Layout">
                {(["grid", "list"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={filters.view === v}
                    aria-label={v === "grid" ? "Grid view" : "List view"}
                    onClick={() => update({ view: v === "grid" ? null : v }, { keepPage: true })}
                    className={cn(
                      "grid size-9 place-items-center rounded-full transition-colors",
                      filters.view === v ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                    )}
                  >
                    {v === "grid" ? <LayoutGrid className="size-4" /> : <Rows3 className="size-4" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {activeChips.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Active filters">
              {activeChips.map((c) => (
                <li key={c.label}>
                  <button
                    type="button"
                    onClick={c.clear}
                    aria-label={`Remove ${c.label} filter`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-card px-3.5 py-1.5 text-xs font-medium capitalize transition-colors hover:bg-secondary"
                  >
                    {c.label} <X className="size-3" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-8">
            {pending ? (
              <ProductGridSkeleton view={filters.view} />
            ) : visible.length === 0 ? (
              <div className="flex flex-col items-center rounded-[2rem] bg-card px-6 py-20 text-center">
                <p className="display-md">No styles found</p>
                <p className="subhead mt-3 text-muted-foreground">Try removing a filter or two.</p>
                <Button onClick={clearAll} className="mt-8 h-11 rounded-full px-7 tracking-[0.15em] uppercase">
                  Clear filters
                </Button>
              </div>
            ) : (
              <ul
                className={cn(
                  filters.view === "grid" ? "grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3" : "flex flex-col gap-4",
                )}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {visible.map((p, i) => (
                    <motion.li
                      key={p.id}
                      layout
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.35, delay: Math.min(i, 8) * 0.03 }}
                    >
                      <ProductCard product={p} layout={filters.view} priority={i < 3} index={i} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </div>

          {pages > 1 && (
            <nav aria-label="Pagination" className="mt-12 flex justify-center gap-2">
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-current={n === page ? "page" : undefined}
                  onClick={() => {
                    update({ page: n === 1 ? null : String(n) });
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={cn(
                    "grid size-11 place-items-center rounded-full border text-sm font-medium transition-colors",
                    n === page
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background hover:border-foreground",
                  )}
                >
                  {n}
                </button>
              ))}
            </nav>
          )}
        </section>
      </div>
    </>
  );
}
