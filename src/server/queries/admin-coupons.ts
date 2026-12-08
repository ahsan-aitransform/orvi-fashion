import "server-only";
import { desc, sql } from "drizzle-orm";
import { db } from "@/db";
import { outer } from "@/db/outer";
import { coupons, orders } from "@/db/schema";
import { assertRole } from "@/lib/auth/session";

/** All coupons with how often they were used on orders that weren't cancelled, and the discount given. */
export async function listAdminCoupons() {
  await assertRole("staff");
  return db
    .select({
      id: coupons.id,
      code: coupons.code,
      description: coupons.description,
      type: coupons.type,
      value: coupons.value,
      minOrder: coupons.minOrder,
      maxDiscount: coupons.maxDiscount,
      startsAt: coupons.startsAt,
      expiresAt: coupons.expiresAt,
      usageLimit: coupons.usageLimit,
      usedCount: coupons.usedCount,
      isActive: coupons.isActive,
      createdAt: coupons.createdAt,
      orders: sql<number>`(select count(*) from ${orders} where ${orders.couponId} = ${outer(coupons.id)} and ${orders.status} not in ('cancelled', 'returned'))::int`,
      discountGiven: sql<number>`(select coalesce(sum(${orders.discount}), 0) from ${orders} where ${orders.couponId} = ${outer(coupons.id)} and ${orders.status} not in ('cancelled', 'returned'))::int`,
    })
    .from(coupons)
    .orderBy(desc(coupons.isActive), desc(coupons.createdAt));
}

export type AdminCoupon = Awaited<ReturnType<typeof listAdminCoupons>>[number];
