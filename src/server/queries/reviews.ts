import "server-only";
import { and, count, desc, eq, gte, sql, type SQL } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { outer } from "@/db/outer";
import { orderItems, orders, products, reviews } from "@/db/schema";
import { assertRole } from "@/lib/auth/session";
import { CATALOG_TAG } from "./catalog";

export const REVIEWS_TAG = "reviews";

/** The reviewer is signed in and has a delivered order with this product. */
const verified = sql<boolean>`(${reviews.userId} is not null and exists (
  select 1 from ${orderItems} oi join ${orders} o on o.id = oi.order_id
  where o.user_id = ${outer(reviews.userId)} and oi.product_id = ${outer(reviews.productId)} and o.status = 'delivered'
))`;

export type PublicReview = {
  id: string;
  authorName: string;
  rating: number;
  title: string | null;
  comment: string;
  createdAt: Date;
  verified: boolean;
};

/** Approved reviews for a product page, newest first. */
export async function getProductReviews(productId: string): Promise<PublicReview[]> {
  "use cache";
  cacheTag(CATALOG_TAG, REVIEWS_TAG);
  cacheLife("minutes");
  return db
    .select({
      id: reviews.id,
      authorName: reviews.authorName,
      rating: reviews.rating,
      title: reviews.title,
      comment: reviews.comment,
      createdAt: reviews.createdAt,
      verified,
    })
    .from(reviews)
    .where(and(eq(reviews.productId, productId), eq(reviews.approved, true)))
    .orderBy(desc(reviews.createdAt))
    .limit(30);
}

/** Recent good reviews for the home page (empty until customers have written some). */
export async function getHomeReviews() {
  "use cache";
  cacheTag(CATALOG_TAG, REVIEWS_TAG);
  cacheLife("minutes");
  return db
    .select({
      id: reviews.id,
      authorName: reviews.authorName,
      rating: reviews.rating,
      comment: reviews.comment,
      product: products.name,
      slug: products.slug,
    })
    .from(reviews)
    .innerJoin(products, eq(products.id, reviews.productId))
    .where(and(eq(reviews.approved, true), gte(reviews.rating, 4), sql`length(${reviews.comment}) >= 30`))
    .orderBy(desc(reviews.rating), desc(reviews.createdAt))
    .limit(3);
}

// ─── Admin ───────────────────────────────────────────────────────────────────

export const REVIEW_FILTERS = ["pending", "approved", "all"] as const;
export type ReviewFilter = (typeof REVIEW_FILTERS)[number];
export type AdminReviewQuery = { filter: ReviewFilter; page: number };

export function parseAdminReviewQuery(sp: Record<string, string | string[] | undefined>): AdminReviewQuery {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  return {
    filter: REVIEW_FILTERS.find((f) => f === one("filter")) ?? "pending",
    page: Math.max(1, Math.min(10_000, Math.floor(Number(one("page")) || 1))),
  };
}

const ADMIN_PAGE = 20;

export async function listAdminReviews(q: AdminReviewQuery) {
  await assertRole("staff");
  const where: SQL | undefined =
    q.filter === "pending"
      ? eq(reviews.approved, false)
      : q.filter === "approved"
        ? eq(reviews.approved, true)
        : undefined;
  const [rows, [{ total }], [tabs]] = await Promise.all([
    db
      .select({
        id: reviews.id,
        authorName: reviews.authorName,
        rating: reviews.rating,
        title: reviews.title,
        comment: reviews.comment,
        approved: reviews.approved,
        createdAt: reviews.createdAt,
        product: products.name,
        slug: products.slug,
        productId: reviews.productId,
        verified,
      })
      .from(reviews)
      .leftJoin(products, eq(products.id, reviews.productId))
      .where(where)
      .orderBy(desc(reviews.createdAt))
      .limit(ADMIN_PAGE)
      .offset((q.page - 1) * ADMIN_PAGE),
    db.select({ total: count() }).from(reviews).where(where),
    db
      .select({
        all: count(),
        pending: sql<number>`count(*) filter (where not ${reviews.approved})::int`,
        approved: sql<number>`count(*) filter (where ${reviews.approved})::int`,
      })
      .from(reviews),
  ]);
  return { rows, total, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE)), tabs };
}

export type AdminReviewRow = Awaited<ReturnType<typeof listAdminReviews>>["rows"][number];
