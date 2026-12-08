"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { coupons } from "@/db/schema";
import { couponSchema, pkDayEnd, pkDayStart } from "@/lib/validation/coupon";
import { action, ActionError } from "@/server/safe-action";

/** Creates or updates a coupon. Codes are unique (upper-case). */
export const saveCoupon = action({ access: "staff", schema: couponSchema }, async (c) => {
  const values = {
    code: c.code,
    description: c.description || null,
    type: c.type,
    // percent stays a percent; fixed is rupees → paisa
    value: c.type === "percent" ? c.value : c.value * 100,
    minOrder: (c.minOrder ?? 0) * 100,
    maxDiscount: c.type === "percent" && c.maxDiscount ? c.maxDiscount * 100 : null,
    startsAt: c.startsOn ? pkDayStart(c.startsOn) : null,
    expiresAt: c.expiresOn ? pkDayEnd(c.expiresOn) : null,
    usageLimit: c.usageLimit ?? null,
    isActive: c.isActive,
    updatedAt: new Date(),
  };
  const clash = await db.query.coupons.findFirst({ where: eq(coupons.code, c.code), columns: { id: true } });
  if (clash && clash.id !== c.id) throw new ActionError(`There is already a coupon ${c.code}.`);

  if (c.id) {
    const [row] = await db.update(coupons).set(values).where(eq(coupons.id, c.id)).returning({ id: coupons.id });
    if (!row) throw new ActionError("That coupon no longer exists.");
  } else {
    await db.insert(coupons).values(values);
  }
  refresh();
  return { code: c.code };
});

export const setCouponActive = action(
  { access: "staff", schema: z.object({ id: z.uuid(), active: z.boolean() }) },
  async ({ id, active }) => {
    await db.update(coupons).set({ isActive: active, updatedAt: new Date() }).where(eq(coupons.id, id));
    refresh();
  },
);

/** Only unused coupons can be deleted; used ones stay for the order history (switch them off instead). */
export const deleteCoupon = action({ access: "staff", schema: z.object({ id: z.uuid() }) }, async ({ id }) => {
  const c = await db.query.coupons.findFirst({ where: eq(coupons.id, id), columns: { usedCount: true } });
  if (!c) return;
  if (c.usedCount > 0) throw new ActionError("This coupon has been used on orders. Switch it off instead.");
  await db.delete(coupons).where(eq(coupons.id, id));
  refresh();
});
