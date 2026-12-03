import type { Category, Gender, Product } from "@/types/product";

export type SortKey = "featured" | "newest" | "price-asc" | "price-desc" | "rating";

export interface ShopFilters {
  categories: Category[];
  gender: Gender | null;
  flag: "new" | "sale" | null;
  q: string;
  sizes: number[];
  colors: string[];
  brands: string[];
  min: number | null;
  max: number | null;
  sort: SortKey;
  view: "grid" | "list";
  page: number;
}

const list = (v: string | null) => (v ? v.split(",").filter(Boolean) : []);
const num = (v: string | null) => (v && !Number.isNaN(Number(v)) ? Number(v) : null);

/** URL search params → typed filters. The URL is the single source of truth for the shop. */
export function parseFilters(sp: URLSearchParams): ShopFilters {
  const flag = sp.get("filter");
  const gender = sp.get("gender");
  const sort = sp.get("sort") as SortKey | null;
  return {
    categories: list(sp.get("category")) as Category[],
    gender: gender === "women" || gender === "men" || gender === "kids" ? gender : null,
    flag: flag === "new" || flag === "sale" ? flag : null,
    q: sp.get("q") ?? "",
    sizes: list(sp.get("size")).map(Number),
    colors: list(sp.get("color")),
    brands: list(sp.get("brand")),
    min: num(sp.get("min")),
    max: num(sp.get("max")),
    sort: sort && ["featured", "newest", "price-asc", "price-desc", "rating"].includes(sort) ? sort : "featured",
    view: sp.get("view") === "list" ? "list" : "grid",
    page: Math.max(1, num(sp.get("page")) ?? 1),
  };
}

export function applyFilters(products: Product[], f: ShopFilters) {
  const q = f.q.trim().toLowerCase();
  const out = products.filter((p) => {
    if (f.categories.length && !f.categories.includes(p.category)) return false;
    // "Women"/"Men" include unisex styles; "Kids" is kids only
    if (f.gender && !(p.gender === f.gender || (f.gender !== "kids" && p.gender === "unisex"))) return false;
    if (f.flag === "new" && !p.isNew) return false;
    if (f.flag === "sale" && !p.compareAtPrice) return false;
    if (q && !`${p.name} ${p.brand} ${p.category} ${p.gender} ${p.description}`.toLowerCase().includes(q)) return false;
    if (f.sizes.length && !f.sizes.some((s) => p.sizes.includes(s))) return false;
    if (f.colors.length && !p.colors.some((c) => f.colors.includes(c.name))) return false;
    if (f.brands.length && !f.brands.includes(p.brand)) return false;
    if (f.min !== null && p.price < f.min) return false;
    if (f.max !== null && p.price > f.max) return false;
    return true;
  });
  const sorters: Record<SortKey, (a: Product, b: Product) => number> = {
    featured: (a, b) => Number(!!b.isBestSeller) - Number(!!a.isBestSeller),
    newest: (a, b) => Number(!!b.isNew) - Number(!!a.isNew),
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating,
  };
  return out.sort(sorters[f.sort]);
}

export function shopTitle(f: ShopFilters) {
  if (f.q) return `Results for “${f.q}”`;
  if (f.flag === "sale") return "Sale";
  if (f.flag === "new") return "New Arrivals";
  if (f.gender) return ({ women: "Women", men: "Men", kids: "Kids", unisex: "Unisex" } as const)[f.gender];
  if (f.categories.length === 1) return f.categories[0][0].toUpperCase() + f.categories[0].slice(1);
  return "All Shoes";
}
