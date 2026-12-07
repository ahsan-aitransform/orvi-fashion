/**
 * Seeds the website's own tables: admin user, store settings and demo coupons.
 * Products, categories and stock come from E-Footwear (read-only views), so they are not seeded.
 *
 * Idempotent: safe to run again; the admin's password is left untouched.
 *
 *   npm run db:seed
 */
import { Pool } from "pg";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { randomUUID } from "node:crypto";
import * as schema from "./schema";

const rupees = (rs: number) => Math.round(rs * 100); // → paisa

async function main() {
  // The website login (orvi_web) can write its own tables; the owner login is not needed here.
  const url = process.env.DATABASE_URL;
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

    console.log("\nDone. Products come from E-Footwear.");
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
