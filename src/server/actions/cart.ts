"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cartItems, carts } from "@/db/schema";
import { action } from "@/server/safe-action";
import { loadLines, MAX_LINES, MAX_QTY_PER_LINE, normaliseLines, priceCart, type PricedLine } from "@/server/pricing";
import type { CartItem } from "@/types/product";

const line = z.object({ variantId: z.uuid(), quantity: z.number().int().min(1).max(MAX_QTY_PER_LINE) });
const lines = z.array(line).max(MAX_LINES);
const couponCode = z.string().trim().toUpperCase().max(40).nullish();

const toCartItem = (l: PricedLine): CartItem => ({
  lineId: l.variantId,
  variantId: l.variantId,
  productId: l.productId,
  slug: l.slug,
  name: l.name,
  image: l.image,
  price: l.unitPrice,
  size: l.size,
  color: l.color,
  quantity: l.quantity,
});

/** Public: authoritative totals for the cart and checkout summaries (prices, stock, coupon, delivery). */
export const quoteCart = action(
  { access: "public", schema: z.object({ lines, couponCode }) },
  async ({ lines, couponCode }) => priceCart(db, lines, couponCode),
);

async function cartIdFor(userId: string) {
  const [row] = await db
    .insert(carts)
    .values({ userId })
    .onConflictDoUpdate({ target: carts.userId, set: { updatedAt: new Date() } })
    .returning({ id: carts.id });
  return row.id;
}

async function readCart(cartId: string) {
  const rows = await db
    .select({ variantId: cartItems.variantId, quantity: cartItems.quantity })
    .from(cartItems)
    .where(eq(cartItems.cartId, cartId));
  return (await loadLines(db, rows)).filter((l) => l.problem !== "unavailable").map(toCartItem);
}

/**
 * Signed in: merge the browser's guest cart into the saved cart (quantities add up, capped) and
 * return the result, which becomes the browser's cart.
 */
export const mergeCart = action({ access: "customer", schema: z.object({ lines }) }, async ({ lines }, { user }) => {
  const cartId = await cartIdFor(user!.id);
  if (lines.length) {
    const existing = await db
      .select({ variantId: cartItems.variantId, quantity: cartItems.quantity })
      .from(cartItems)
      .where(eq(cartItems.cartId, cartId));
    const merged = normaliseLines([...existing, ...lines]);
    const valid = new Set((await loadLines(db, merged)).map((l) => l.variantId));
    await db.transaction(async (tx) => {
      for (const l of merged.filter((m) => valid.has(m.variantId))) {
        await tx
          .insert(cartItems)
          .values({ cartId, variantId: l.variantId, quantity: l.quantity })
          .onConflictDoUpdate({
            target: [cartItems.cartId, cartItems.variantId],
            set: { quantity: l.quantity, updatedAt: new Date() },
          });
      }
    });
  }
  return readCart(cartId);
});

/** Signed in: set one line's quantity (0 removes it). */
export const saveCartLine = action(
  {
    access: "customer",
    schema: z.object({ variantId: z.uuid(), quantity: z.number().int().min(0).max(MAX_QTY_PER_LINE) }),
  },
  async ({ variantId, quantity }, { user }) => {
    const cartId = await cartIdFor(user!.id);
    if (quantity === 0) {
      await db.delete(cartItems).where(and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)));
      return;
    }
    await db
      .insert(cartItems)
      .values({ cartId, variantId, quantity })
      .onConflictDoUpdate({
        target: [cartItems.cartId, cartItems.variantId],
        set: { quantity, updatedAt: new Date() },
      });
  },
);

export const clearSavedCart = action({ access: "customer", schema: z.object({}) }, async (_input, { user }) => {
  const [cart] = await db.select({ id: carts.id }).from(carts).where(eq(carts.userId, user!.id));
  if (cart) await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));
});
