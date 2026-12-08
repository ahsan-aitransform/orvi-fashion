"use server";

import { and, eq } from "drizzle-orm";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { products, reviews } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { reviewSchema } from "@/lib/validation/review";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { CATALOG_TAG } from "@/server/queries/catalog";
import { REVIEWS_TAG } from "@/server/queries/reviews";
import { action, ActionError } from "@/server/safe-action";

/**
 * A customer's review. Anyone can write one (most orders are guest COD orders); it appears only after
 * staff approve it. Signed-in customers get one review per product; reviews from customers whose order
 * with this product was delivered show "Verified buyer".
 */
export const submitReview = action({ access: "public", schema: reviewSchema }, async (input) => {
  const limit = await rateLimit("review-ip", await clientIp(), { limit: 5, windowSec: 3600 });
  if (!limit.ok) throw new ActionError("You’ve sent several reviews already. Please try again later.");

  const product = await db.query.products.findFirst({
    where: and(eq(products.id, input.productId), eq(products.isActive, true)),
    columns: { id: true },
  });
  if (!product) throw new ActionError("That product is no longer available.");

  const user = await getCurrentUser();
  if (user) {
    const existing = await db.query.reviews.findFirst({
      where: and(eq(reviews.productId, input.productId), eq(reviews.userId, user.id)),
      columns: { id: true },
    });
    if (existing) throw new ActionError("You’ve already reviewed this product. Thank you!");
  }

  await db.insert(reviews).values({
    productId: input.productId,
    userId: user?.id ?? null,
    authorName: input.name,
    rating: input.rating,
    title: input.title || null,
    comment: input.comment,
    approved: false,
  });
});

/** Publish or hide a review. */
export const setReviewApproved = action(
  { access: "staff", schema: z.object({ ids: z.array(z.uuid()).min(1).max(100), approved: z.boolean() }) },
  async ({ ids, approved }) => {
    for (const id of ids) await db.update(reviews).set({ approved }).where(eq(reviews.id, id));
    updateTag(REVIEWS_TAG);
    updateTag(CATALOG_TAG); // product ratings
    refresh();
  },
);

export const deleteReviews = action(
  { access: "staff", schema: z.object({ ids: z.array(z.uuid()).min(1).max(100) }) },
  async ({ ids }) => {
    for (const id of ids) await db.delete(reviews).where(eq(reviews.id, id));
    updateTag(REVIEWS_TAG);
    updateTag(CATALOG_TAG); // product ratings
    refresh();
  },
);
