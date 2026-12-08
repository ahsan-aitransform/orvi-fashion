import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { and, asc, desc, eq, exists, gt, ilike, inArray, isNotNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  categories,
  productImages,
  products,
  productVariants,
  reviews,
  storeSettings,
  variantStoreStock,
} from "@/db/schema";
import type { ShopFilters } from "@/lib/shop-filters";
import type { Gender, Product, ProductColor } from "@/types/product";

/**
 * Storefront reads. Products come from E-Footwear (views in the `web` schema), which changes them
 * without telling the website, so catalogue reads are cached for about a minute ("minutes" profile)
 * instead of hours. Tags still let website actions refresh at once with updateTag():
 *   "catalog"          every product listing and product page
 *   "product:<slug>"   one product page
 *   "settings"         store settings (delivery fee, contact details)
 */
export const CATALOG_TAG = "catalog";
export const SETTINGS_TAG = "settings";
export const productTag = (slug: string) => `product:${slug}`;

export const SHOP_PAGE_SIZE = 12;

const sizeCompare = (a: string, b: string) => {
  const na = Number(a);
  const nb = Number(b);
  return Number.isNaN(na) || Number.isNaN(nb) ? a.localeCompare(b) : na - nb;
};

// ─── Mapping ─────────────────────────────────────────────────────────────────

type ProductRow = Awaited<ReturnType<typeof loadProducts>>[number];

/**
 * Ratings come from the website's approved reviews (E-Footwear has none). Correlated to the relational
 * query's "products" alias, so only for db.query.products (loadProducts) and its orderBy.
 */
const reviewStats = {
  ratingX10: sql<number>`(select coalesce(round(avg(r.rating) * 10), 0)::int from ${reviews} r where r.product_id = "products"."id" and r.approved)`,
  reviewCount: sql<number>`(select count(*)::int from ${reviews} r where r.product_id = "products"."id" and r.approved)`,
};

function loadProducts(where?: SQL, orderBy: SQL[] = [], limit?: number, offset?: number) {
  return db.query.products.findMany({
    where,
    orderBy,
    limit,
    offset,
    extras: {
      reviewX10: reviewStats.ratingX10.as("review_x10"),
      reviewN: reviewStats.reviewCount.as("review_n"),
    },
    with: {
      category: { columns: { slug: true, name: true } },
      images: { columns: { url: true }, orderBy: [asc(productImages.sortOrder)] },
      variants: {
        columns: { id: true, size: true, color: true, colorHex: true, stock: true, price: true },
        where: eq(productVariants.isActive, true),
        orderBy: [asc(productVariants.sortOrder), asc(productVariants.sku)],
        with: {
          stores: {
            columns: { storeName: true, stock: true },
            where: gt(variantStoreStock.stock, 0),
            orderBy: [desc(variantStoreStock.isPrimary), asc(variantStoreStock.storeName)],
          },
        },
      },
    },
  });
}

/** Stores with any size in stock; the main store comes first because each list is ordered that way. */
function storeNames(variants: ProductRow["variants"]) {
  const names = new Set<string>();
  for (const v of variants) for (const st of v.stores) names.add(st.storeName);
  return [...names];
}

function toView(p: ProductRow): Product {
  const colors = new Map<string, ProductColor>();
  const sizes = new Set<string>();
  for (const v of p.variants) {
    if (!colors.has(v.color)) colors.set(v.color, { name: v.color, hex: v.colorHex ?? "#C8A45D" });
    sizes.add(v.size);
  }
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    category: p.category?.slug ?? "",
    categoryName: p.category?.name ?? "Shoes",
    gender: p.gender as Gender,
    price: p.price,
    compareAtPrice: p.compareAtPrice ?? undefined,
    colors: [...colors.values()],
    sizes: [...sizes].sort(sizeCompare),
    rating: p.reviewX10 / 10,
    reviewCount: p.reviewN,
    isNew: p.isNew,
    isBestSeller: p.featured,
    description: p.description,
    details: p.details,
    images: p.images.length ? p.images.map((i) => i.url) : ["/images/products/placeholder.svg"],
    variants: p.variants.map(({ id, size, color, stock, price, stores }) => ({
      id,
      size,
      color,
      stock,
      price,
      stores: stores.map((st) => ({ name: st.storeName, stock: st.stock })),
    })),
    stores: storeNames(p.variants),
  };
}

// ─── Store settings ──────────────────────────────────────────────────────────

export type PublicSettings = {
  deliveryFee: number;
  freeDeliveryThreshold: number;
  storeAddress: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  hours: string | null;
};

const DEFAULT_SETTINGS: PublicSettings = {
  deliveryFee: 25000,
  freeDeliveryThreshold: 500000,
  storeAddress: "Nishter Road, Multan",
  phone: null,
  whatsapp: null,
  email: null,
  hours: null,
};

export async function getPublicSettings(): Promise<PublicSettings> {
  "use cache";
  cacheTag(SETTINGS_TAG);
  cacheLife("hours");
  const [row] = await db.select().from(storeSettings).where(eq(storeSettings.id, 1));
  if (!row) return DEFAULT_SETTINGS;
  const { deliveryFee, freeDeliveryThreshold, storeAddress, phone, whatsapp, email, hours } = row;
  return { deliveryFee, freeDeliveryThreshold, storeAddress, phone, whatsapp, email, hours };
}

// ─── Facets & categories ─────────────────────────────────────────────────────

export async function getCategories() {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("minutes");
  return db
    .select({ slug: categories.slug, name: categories.name, image: categories.image })
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

export type ShopFacets = Awaited<ReturnType<typeof getShopFacets>>;

/** Filter options for the shop sidebar, from live products only. */
export async function getShopFacets() {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("minutes");
  const live = eq(products.isActive, true);
  const [cats, brands, colors, sizes, [price]] = await Promise.all([
    getCategories(),
    db.selectDistinct({ brand: products.brand }).from(products).where(live).orderBy(asc(products.brand)),
    db
      .selectDistinctOn([productVariants.color], { name: productVariants.color, hex: productVariants.colorHex })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(and(live, eq(productVariants.isActive, true)))
      .orderBy(asc(productVariants.color)),
    db
      .selectDistinct({ size: productVariants.size })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(and(live, eq(productVariants.isActive, true))),
    db
      .select({ max: sql<number>`coalesce(max(${products.price}), 0)::int` })
      .from(products)
      .where(live),
  ]);
  return {
    categories: cats.map(({ slug, name }) => ({ slug, name })),
    brands: brands.map((b) => b.brand),
    colors: colors.map((c) => ({ name: c.name, hex: c.hex ?? "#C8A45D" })),
    sizes: sizes.map((s) => s.size).sort(sizeCompare),
    /** Whole rupees, rounded up to the next 1,000 (the price slider works in rupees). */
    maxPriceRs: Math.max(1000, Math.ceil(price.max / 100 / 1000) * 1000),
  };
}

// ─── Shop listing (filters, search, sort, pagination in SQL) ─────────────────

type ListingFilters = Omit<ShopFilters, "view">;

/**
 * The outer product row inside correlated sub-queries. Drizzle writes `products.id` there as
 * "web"."products"."id", which doesn't match the "products" alias of relational queries, so the
 * reference is written by hand ("products" also names the table in plain selects).
 */
const outerProduct = { id: sql.raw(`"products"."id"`), categoryId: sql.raw(`"products"."category_id"`) };

function listingWhere(f: ListingFilters): SQL {
  const conds: SQL[] = [eq(products.isActive, true)];

  if (f.categories.length) {
    conds.push(
      inArray(
        products.categoryId,
        db.select({ id: categories.id }).from(categories).where(inArray(categories.slug, f.categories)),
      ),
    );
  }
  // "Women" and "Men" include unisex styles; "Kids" is kids only.
  if (f.gender === "kids") conds.push(eq(products.gender, "kids"));
  else if (f.gender) conds.push(inArray(products.gender, [f.gender, "unisex"]));

  if (f.flag === "new") conds.push(eq(products.isNew, true));
  if (f.flag === "sale") conds.push(isNotNull(products.compareAtPrice));
  if (f.brands.length) conds.push(inArray(products.brand, f.brands));
  if (f.min !== null) conds.push(sql`${products.price} >= ${Math.round(f.min * 100)}`);
  if (f.max !== null) conds.push(sql`${products.price} <= ${Math.round(f.max * 100)}`);

  const variantMatch = (cond: SQL) =>
    exists(
      db
        .select({ one: sql`1` })
        .from(productVariants)
        .where(and(sql`${productVariants.productId} = ${outerProduct.id}`, eq(productVariants.isActive, true), cond)),
    );
  if (f.sizes.length) conds.push(variantMatch(inArray(productVariants.size, f.sizes)));
  if (f.colors.length) conds.push(variantMatch(inArray(productVariants.color, f.colors)));

  const q = f.q.trim().slice(0, 80);
  if (q) {
    const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    conds.push(
      or(
        ilike(products.name, pattern),
        ilike(products.brand, pattern),
        ilike(products.description, pattern),
        sql`${products.gender}::text ilike ${pattern}`,
        exists(
          db
            .select({ one: sql`1` })
            .from(categories)
            .where(and(sql`${categories.id} = ${outerProduct.categoryId}`, ilike(categories.name, pattern))),
        ),
      )!,
    );
  }
  return and(...conds)!;
}

const SORTS: Record<ShopFilters["sort"], SQL[]> = {
  featured: [desc(products.featured), desc(products.soldCount), desc(products.createdAt), asc(products.name)],
  newest: [desc(products.isNew), desc(products.createdAt), asc(products.name)],
  "price-asc": [asc(products.price), asc(products.name)],
  "price-desc": [desc(products.price), asc(products.name)],
  rating: [sql`${reviewStats.ratingX10} desc`, sql`${reviewStats.reviewCount} desc`, asc(products.name)],
};

export async function searchProducts(f: ListingFilters) {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("minutes");
  const where = listingWhere(f);
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(products)
    .where(where);
  const pages = Math.max(1, Math.ceil(total / SHOP_PAGE_SIZE));
  const page = Math.min(Math.max(1, f.page), pages);
  const rows = await loadProducts(where, SORTS[f.sort], SHOP_PAGE_SIZE, (page - 1) * SHOP_PAGE_SIZE);
  return { items: rows.map(toView), total, page, pages };
}

// ─── Product pages & collections ─────────────────────────────────────────────

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheTag(CATALOG_TAG, productTag(slug));
  cacheLife("minutes");
  const [row] = await loadProducts(and(eq(products.slug, slug), eq(products.isActive, true)), [], 1);
  return row ? toView(row) : null;
}

export async function getRelatedProducts(productId: string, category: string, gender: Gender, count = 4) {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("minutes");
  const sameCategory = inArray(
    products.categoryId,
    db.select({ id: categories.id }).from(categories).where(eq(categories.slug, category)),
  );
  const rows = await loadProducts(
    and(eq(products.isActive, true), ne(products.id, productId), or(sameCategory, eq(products.gender, gender))),
    [sql`(${sameCategory}) desc`, desc(products.featured), desc(products.soldCount)],
    count,
  );
  return rows.map(toView);
}

/** New arrivals and best sellers for the home page carousel. */
export async function getShowcase() {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("minutes");
  const live = eq(products.isActive, true);
  const [fresh, best] = await Promise.all([
    loadProducts(and(live, eq(products.isNew, true)), [desc(products.createdAt)], 8),
    loadProducts(and(live, eq(products.featured, true)), [desc(products.soldCount), asc(products.name)], 8),
  ]);
  return { newArrivals: fresh.map(toView), bestSellers: best.map(toView) };
}

/** Products for a list of ids (wishlist), in the order given; unknown or hidden ids are dropped. */
export async function getProductsByIds(ids: string[]) {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("minutes");
  if (!ids.length) return [];
  const rows = await loadProducts(and(eq(products.isActive, true), inArray(products.id, ids)));
  const byId = new Map(rows.map((r) => [r.id, toView(r)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** Lightweight results for the search dialog. */
export async function quickSearch(q: string) {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("minutes");
  if (!q.trim()) return [];
  const where = listingWhere({
    q,
    categories: [],
    gender: null,
    flag: null,
    sizes: [],
    colors: [],
    brands: [],
    min: null,
    max: null,
    sort: "featured",
    page: 1,
  });
  const rows = await loadProducts(where, SORTS.featured, 6);
  return rows.map((r) => {
    const v = toView(r);
    return { id: v.id, slug: v.slug, name: v.name, brand: v.brand, price: v.price, image: v.images[0] };
  });
}

export async function getProductSlugs() {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("minutes");
  return db
    .select({ slug: products.slug, updatedAt: products.updatedAt })
    .from(products)
    .where(eq(products.isActive, true))
    .orderBy(asc(products.slug));
}
