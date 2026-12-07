import { loadEnvFile } from "node:process";
import { defineConfig } from "drizzle-kit";

// drizzle-kit doesn't read .env.local on its own (Next.js does at runtime).
try {
  loadEnvFile(".env.local");
} catch {
  // CI / production: variables come from the environment.
}

// Migrations change tables, so they run as the database owner, not the website's limited login.
// Run `npm run pos:setup` first (it creates the web schema, web.company_id() and the login).
const url = process.env.POS_ADMIN_DATABASE_URL;
if (!url) throw new Error("Set POS_ADMIN_DATABASE_URL (owner connection) in .env.local");

export default defineConfig({
  dialect: "postgresql",
  // Only the website's own tables; the catalogue views (src/db/catalog.ts) come from src/db/pos/setup.sql.
  schema: "./src/db/tables.ts",
  out: "./src/db/migrations",
  dbCredentials: { url },
  // Never look at or touch E-Footwear's schemas.
  schemaFilter: ["web"],
  migrations: { schema: "web", table: "__drizzle_migrations" },
  strict: true,
  verbose: true,
});
