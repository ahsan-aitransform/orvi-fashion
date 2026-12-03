import "server-only";
import { count, eq, inArray, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, productVariants, users } from "@/db/schema";
import { assertRole } from "@/lib/auth/session";

/** Catalogue and team counts for the dashboard header. (Sales figures arrive with orders.) */
export async function getOverviewCounts() {
  // Data Access Layer: admin data is never returned without a fresh role check.
  await assertRole("staff");
  const [[p], [low], [team]] = await Promise.all([
    db
      .select({ total: count(), active: sql<number>`count(*) filter (where ${products.isActive})::int` })
      .from(products),
    db
      .select({ low: count(), out: sql<number>`count(*) filter (where ${productVariants.stock} = 0)::int` })
      .from(productVariants)
      .where(lte(productVariants.stock, productVariants.lowStockThreshold)),
    db
      .select({ n: count() })
      .from(users)
      .where(inArray(users.role, ["staff", "admin"])),
  ]);
  const [{ units }] = await db
    .select({ units: sql<number>`coalesce(sum(${productVariants.stock}), 0)::int` })
    .from(productVariants)
    .where(eq(productVariants.isActive, true));
  return { products: p.total, activeProducts: p.active, lowStock: low.low, outOfStock: low.out, units, team: team.n };
}
