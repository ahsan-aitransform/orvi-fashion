import { loadEnvFile } from "node:process";
import { defineConfig } from "drizzle-kit";

// drizzle-kit doesn't read .env.local on its own (Next.js does at runtime).
try {
  loadEnvFile(".env.local");
} catch {
  // CI / Vercel: variables come from the environment.
}

// Migrations use the direct (non-pooled) connection, as Neon recommends for DDL.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL (and ideally DATABASE_URL_UNPOOLED) in .env.local");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
