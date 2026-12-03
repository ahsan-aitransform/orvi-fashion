"use server";

import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { products, wishlistItems } from "@/db/schema";
import { action } from "@/server/safe-action";

/** Signed in: add the browser's guest wishlist to the saved one and return all saved ids (newest first). */
export const mergeWishlist = action(
  { access: "customer", schema: z.object({ ids: z.array(z.uuid()).max(100) }) },
  async ({ ids }, { user }) => {
    if (ids.length) {
      const live = await db
        .select({ id: products.id })
        .from(products)
        .where(and(inArray(products.id, ids), eq(products.isActive, true)));
      if (live.length) {
        await db
          .insert(wishlistItems)
          .values(live.map((p) => ({ userId: user!.id, productId: p.id })))
          .onConflictDoNothing();
      }
    }
    const rows = await db
      .select({ id: wishlistItems.productId })
      .from(wishlistItems)
      .where(eq(wishlistItems.userId, user!.id))
      .orderBy(desc(wishlistItems.createdAt));
    return rows.map((r) => r.id);
  },
);

export const setWishlisted = action(
  { access: "customer", schema: z.object({ productId: z.uuid(), saved: z.boolean() }) },
  async ({ productId, saved }, { user }) => {
    if (saved) {
      await db.insert(wishlistItems).values({ userId: user!.id, productId }).onConflictDoNothing();
    } else {
      await db
        .delete(wishlistItems)
        .where(and(eq(wishlistItems.userId, user!.id), eq(wishlistItems.productId, productId)));
    }
  },
);
