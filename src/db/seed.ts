/**
 * Seeds the database: admin user, store settings, categories, optional demo products (images + size × colour
 * variants with stock) and demo coupons.
 *
 * Idempotent: safe to run again. Existing rows are updated by slug/code; existing variant stock
 * and the admin's password are left untouched.
 *
 *   npm run db:seed
 */
import { Pool } from "@neondatabase/serverless";
import { hashPassword } from "better-auth/crypto";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-serverless";
import { randomUUID } from "node:crypto";
import * as schema from "./schema";
import { seedCategories, seedProducts } from "./seed-data";

const rupees = (rs: number) => Math.round(rs * 100); // → paisa

/**
 * Deterministic stock so a fresh DB always gets the same numbers: mostly 5–24 pairs, with about
 * one variant in ten at 0–3 so the low-stock alerts have something to show.
 */
function initialStock(sku: string) {
  let h = 0;
  for (const ch of sku) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return h % 10 === 0 ? (h >>> 4) % 4 : 5 + ((h >>> 4) % 20);
}

const skuPart = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, "");

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (see .env.example)");
  const pool = new Pool({ connectionString: url });
  const db = drizzle({ client: pool, schema });

  try {
    await seedAdmin(db);

    await db
      .insert(schema.storeSettings)
      .values({
        id: 1,
        deliveryFee: rupees(250),
        freeDeliveryThreshold: rupees(5000),
        storeAddress: "Nishter Road, Multan, Punjab, Pakistan",
        phone: "+92 300 0000000", // PLACEHOLDER: set the real number in Admin → Settings
        whatsapp: "+92 300 0000000", // PLACEHOLDER
        email: "hello@orvifashion.pk", // PLACEHOLDER
        hours: "Mon–Sun · 11 AM – 10 PM", // PLACEHOLDER
      })
      .onConflictDoNothing();
    console.log("✓ store settings");

    const categoryIds = new Map<string, string>();
    for (const [i, c] of seedCategories.entries()) {
      const [row] = await db
        .insert(schema.categories)
        .values({ name: c.name, slug: c.slug, sortOrder: i })
        .onConflictDoUpdate({ target: schema.categories.slug, set: { name: c.name, sortOrder: i } })
        .returning({ id: schema.categories.id });
      categoryIds.set(c.slug, row.id);
    }
    console.log(`✓ ${categoryIds.size} categories`);

    // Demo catalogue: off by default (real products are added in /admin/products or imported
    // from CSV). Run with SEED_DEMO_PRODUCTS=true to load the 16 sample products.
    const demo = process.env.SEED_DEMO_PRODUCTS === "true";
    let variantCount = 0;
    for (const [i, p] of (demo ? seedProducts : []).entries()) {
      const values = {
        name: p.name,
        slug: p.slug,
        description: p.description,
        details: p.details,
        price: rupees(p.price),
        compareAtPrice: p.compareAtPrice ? rupees(p.compareAtPrice) : null,
        categoryId: categoryIds.get(p.category) ?? null,
        gender: p.gender,
        brand: p.brand,
        featured: !!p.isBestSeller,
        isNew: !!p.isNew,
        isActive: true,
      };
      const [product] = await db
        .insert(schema.products)
        .values(values)
        .onConflictDoUpdate({ target: schema.products.slug, set: values })
        .returning({ id: schema.products.id });

      await db.transaction(async (tx) => {
        await tx.delete(schema.productImages).where(eq(schema.productImages.productId, product.id));
        await tx
          .insert(schema.productImages)
          .values(p.images.map((url, sortOrder) => ({ productId: product.id, url, alt: p.name, sortOrder })));

        const code = `ORV${String(i + 1).padStart(3, "0")}`;
        const variants = p.colors.flatMap((color, ci) =>
          p.sizes.map((size, si) => {
            const sku = `${code}-${skuPart(color.name)}-${size}`;
            return {
              productId: product.id,
              size: String(size),
              color: color.name,
              colorHex: color.hex,
              sku,
              stock: initialStock(sku),
              sortOrder: ci * 100 + si,
            };
          }),
        );
        // Existing variants keep their stock (staff may have adjusted it); only display order is refreshed.
        const existing = new Set(
          (
            await tx
              .select({ sku: schema.productVariants.sku })
              .from(schema.productVariants)
              .where(eq(schema.productVariants.productId, product.id))
          ).map((v) => v.sku),
        );
        for (const v of variants.filter((v) => existing.has(v.sku))) {
          await tx
            .update(schema.productVariants)
            .set({ sortOrder: v.sortOrder, colorHex: v.colorHex })
            .where(eq(schema.productVariants.sku, v.sku));
        }
        const fresh = variants.filter((v) => !existing.has(v.sku));
        const inserted = fresh.length
          ? await tx
              .insert(schema.productVariants)
              .values(fresh)
              .returning({ id: schema.productVariants.id, stock: schema.productVariants.stock })
          : [];
        if (inserted.length) {
          await tx.insert(schema.inventoryLogs).values(
            inserted.map((v) => ({
              variantId: v.id,
              change: v.stock,
              stockAfter: v.stock,
              reason: "initial" as const,
              note: "Seed",
            })),
          );
        }
        variantCount += variants.length;
      });
    }
    console.log(
      demo
        ? `✓ ${seedProducts.length} demo products, ${variantCount} variants`
        : "• demo products skipped (set SEED_DEMO_PRODUCTS=true to load them)",
    );

    await db
      .insert(schema.coupons)
      .values([
        { code: "ORVI10", type: "percent", value: 10, description: "Demo coupon: 10% off. Deactivate before launch." },
        {
          code: "WELCOME15",
          type: "percent",
          value: 15,
          minOrder: rupees(5000),
          description: "Demo coupon: 15% off orders over Rs 5,000. Deactivate before launch.",
        },
      ])
      .onConflictDoNothing();
    console.log("✓ demo coupons (ORVI10, WELCOME15)");

    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.products);
    console.log(`\nDone. ${n} products in the database.`);
  } finally {
    await pool.end();
  }
}

/** Creates the admin from SEED_ADMIN_* (hashed the way Better Auth's email/password login expects). */
async function seedAdmin(db: ReturnType<typeof drizzle<typeof schema>>) {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const name = process.env.SEED_ADMIN_NAME?.trim() || "Store Admin";
  if (!email || !password) {
    console.log("• SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set: skipping admin user");
    return;
  }
  if (password.length < 8) throw new Error("SEED_ADMIN_PASSWORD must be at least 8 characters");

  const existing = await db.query.users.findFirst({ where: eq(schema.users.email, email) });
  if (existing) {
    if (existing.role !== "admin") {
      await db.update(schema.users).set({ role: "admin" }).where(eq(schema.users.id, existing.id));
    }
    console.log(`✓ admin ${email} (already existed; password unchanged)`);
    return;
  }

  const id = randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(schema.users).values({ id, name, email, emailVerified: true, role: "admin" });
    await tx.insert(schema.accounts).values({
      id: randomUUID(),
      userId: id,
      accountId: id,
      providerId: "credential",
      password: await hashPassword(password),
    });
  });
  console.log(`✓ admin ${email} created`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
