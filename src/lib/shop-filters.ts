import type { Category, Gender } from "@/types/product";

export type SortKey = "featured" | "newest" | "price-asc" | "price-desc" | "rating";

export interface ShopFilters {
  categories: Category[];
  gender: Gender | null;
  flag: "new" | "sale" | null;
  q: string;
  sizes: string[];
  colors: string[];
  brands: string[];
  /** Whole rupees (the URL and the price slider use rupees; SQL converts to paisa). */
  min: number | null;
  max: number | null;
  sort: SortKey;
  view: "grid" | "list";
  page: number;
}

type ParamSource = URLSearchParams | Record<string, string | string[] | undefined>;

const SORTS: SortKey[] = ["featured", "newest", "price-asc", "price-desc", "rating"];
const MAX_LIST = 20;

function getter(sp: ParamSource) {
  return (key: string): string | null => {
    if (sp instanceof URLSearchParams) return sp.get(key);
    const v = sp[key];
    return (Array.isArray(v) ? v[0] : v) ?? null;
  };
}
const list = (v: string | null) =>
  v
    ? v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, MAX_LIST)
    : [];
const num = (v: string | null) => (v && /^\d{1,7}$/.test(v) ? Number(v) : null);

/** URL search params → typed, bounded filters. The URL is the single source of truth for the shop. */
export function parseFilters(sp: ParamSource): ShopFilters {
  const get = getter(sp);
  const flag = get("filter");
  const gender = get("gender");
  const sort = get("sort") as SortKey | null;
  return {
    categories: list(get("category")),
    gender: gender === "women" || gender === "men" || gender === "kids" ? gender : null,
    flag: flag === "new" || flag === "sale" ? flag : null,
    q: (get("q") ?? "").slice(0, 80),
    sizes: list(get("size")),
    colors: list(get("color")),
    brands: list(get("brand")),
    min: num(get("min")),
    max: num(get("max")),
    sort: sort && SORTS.includes(sort) ? sort : "featured",
    view: get("view") === "list" ? "list" : "grid",
    page: Math.min(500, Math.max(1, num(get("page")) ?? 1)),
  };
}

export function shopTitle(f: ShopFilters, categoryNames?: Record<string, string>) {
  if (f.q) return `Results for “${f.q}”`;
  if (f.flag === "sale") return "Sale";
  if (f.flag === "new") return "New Arrivals";
  if (f.gender) return ({ women: "Women", men: "Men", kids: "Kids", unisex: "Unisex" } as const)[f.gender];
  if (f.categories.length === 1) {
    const c = f.categories[0];
    return categoryNames?.[c] ?? c[0].toUpperCase() + c.slice(1);
  }
  return "All Shoes";
}

/** The filters that change the query (layout is presentation only), used as the cache key. */
export function listingFilters({ view: _view, ...rest }: ShopFilters): Omit<ShopFilters, "view"> {
  return rest;
}
