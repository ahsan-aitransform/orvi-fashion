import "server-only";
import { and, asc, count, desc, eq, exists, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, productImages, products, productVariants } from "@/db/schema";
import { assertRole } from "@/lib/auth/session";

export const ADMIN_PAGE_SIZES = [20, 50, 100] as const;
export const ADMIN_PRODUCT_SORTS = ["updated", "name", "price", "stock"] as const;
export type AdminProductSort = (typeof ADMIN_PRODUCT_SORTS)[number];
export type AdminProductStatus = "all" | "active" | "draft" | "low" | "out";

export type AdminProductQuery = {
  q: string;
  category: string;
  status: AdminProductStatus;
  sort: AdminProductSort;
  dir: "asc" | "desc";
  page: number;
  size: number;
};

export function parseAdminProductQuery(sp: Record<string, string | string[] | undefined>): AdminProductQuery {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const sort = (ADMIN_PRODUCT_SORTS as readonly string[]).includes(one("sort"))
    ? (one("sort") as AdminProductSort)
    : "updated";
  const size = Number(one("size"));
  return {
    q: one("q").trim().slice(0, 80),
    category: one("category").slice(0, 80),
    status: (["active", "draft", "low", "out"] as const).find((s) => s === one("status")) ?? "all",
    sort,
    dir: one("dir") === "asc" ? "asc" : one("dir") === "desc" ? "desc" : sort === "name" ? "asc" : "desc",
    page: Math.max(1, Math.min(10_000, Math.floor(Number(one("page")) || 1))),
    size: (ADMIN_PAGE_SIZES as readonly number[]).includes(size) ? size : 20,
  };
}

const totalStock = sql<number>`coalesce((select sum(${productVariants.stock}) from ${productVariants} where ${productVariants.productId} = ${products.id} and ${productVariants.isActive}), 0)::int`;
const variantCount = sql<number>`(select count(*) from ${productVariants} where ${productVariants.productId} = ${products.id})::int`;
const lowVariants = sql<number>`(select count(*) from ${productVariants} where ${productVariants.productId} = ${products.id} and ${productVariants.isActive} and ${productVariants.stock} <= ${productVariants.lowStockThreshold})::int`;
const firstImage = sql<
  string | null
>`(select ${productImages.url} from ${productImages} where ${productImages.productId} = ${products.id} order by ${productImages.sortOrder} limit 1)`;

/** Admin product list: search, filters, sort and pagination all in SQL. */
export async function listAdminProducts(q: AdminProductQuery) {
  await assertRole("staff");
  const where: SQL[] = [];
  if (q.q) {
    const term = `%${q.q.replace(/[\%_]/g, "\$&")}%`;
    where.push(
      or(
        ilike(products.name, term),
        ilike(products.brand, term),
        ilike(products.slug, term),
        exists(
          db
            .select({ one: sql`1` })
            .from(productVariants)
            .where(and(eq(productVariants.productId, products.id), ilike(productVariants.sku, term))),
        ),
      )!,
    );
  }
  if (q.category === "none") where.push(sql`${products.categoryId} is null`);
  else if (q.category) where.push(eq(categories.slug, q.category));
  if (q.status === "active") where.push(eq(products.isActive, true));
  if (q.status === "draft") where.push(eq(products.isActive, false));
  if (q.status === "low") where.push(sql`${lowVariants} > 0`);
  if (q.status === "out") where.push(sql`${totalStock} = 0`);
  const filter = where.length ? and(...where) : undefined;

  const dir = q.dir === "asc" ? asc : desc;
  const order = {
    updated: [dir(products.updatedAt)],
    name: [dir(products.name)],
    price: [dir(products.price), asc(products.name)],
    stock: [dir(totalStock), asc(products.name)],
  }[q.sort];

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: products.id,
        name: products.name,
        slug: products.slug,
        brand: products.brand,
        category: categories.name,
        price: products.price,
        compareAtPrice: products.compareAtPrice,
        isActive: products.isActive,
        featured: products.featured,
        isNew: products.isNew,
        updatedAt: products.updatedAt,
        image: firstImage,
        stock: totalStock,
        variants: variantCount,
        lowVariants,
      })
      .from(products)
      .leftJoin(categories, eq(categories.id, products.categoryId))
      .where(filter)
      .orderBy(...order)
      .limit(q.size)
      .offset((q.page - 1) * q.size),
    db
      .select({ total: count() })
      .from(products)
      .leftJoin(categories, eq(categories.id, products.categoryId))
      .where(filter),
  ]);
  return { rows, total, pages: Math.max(1, Math.ceil(total / q.size)) };
}

export type AdminProductRow = Awaited<ReturnType<typeof listAdminProducts>>["rows"][number];

export async function listCategoryOptions() {
  await assertRole("staff");
  return db
    .select({ id: categories.id, name: categories.name, slug: categories.slug })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

/** One product with everything the editor needs (prices converted to rupees for the form). */
export async function getAdminProduct(id: string) {
  await assertRole("staff");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const p = await db.query.products.findFirst({
    where: eq(products.id, id),
    with: {
      images: { orderBy: [asc(productImages.sortOrder)] },
      variants: { orderBy: [asc(productVariants.sortOrder), asc(productVariants.sku)] },
    },
  });
  if (!p) return null;
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    brand: p.brand,
    categoryId: p.categoryId,
    gender: p.gender,
    description: p.description,
    details: p.details,
    price: p.price / 100,
    compareAtPrice: p.compareAtPrice === null ? null : p.compareAtPrice / 100,
    isActive: p.isActive,
    featured: p.featured,
    isNew: p.isNew,
    images: p.images.map((i) => ({ url: i.url, alt: i.alt ?? "" })),
    variants: p.variants.map((v) => ({
      id: v.id,
      size: v.size,
      color: v.color,
      colorHex: v.colorHex ?? "",
      sku: v.sku,
      stock: v.stock,
      isActive: v.isActive,
    })),
  };
}

export type AdminProduct = NonNullable<Awaited<ReturnType<typeof getAdminProduct>>>;
