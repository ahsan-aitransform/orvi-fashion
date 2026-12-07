import "server-only";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

/**
 * The shared E-Footwear PostgreSQL database, through the website's limited login (`orvi_web`):
 * it can use the `web` schema only (own tables + read-only catalogue views).
 *
 * One pool per server instance; cached on globalThis so dev hot reloads don't open new pools.
 */
const globalForDb = globalThis as unknown as { orviPgPool?: Pool };

function getPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
  return (globalForDb.orviPgPool ??= new Pool({ connectionString, max: 10, idleTimeoutMillis: 30_000 }));
}

export const db = drizzle({ client: getPool(), schema });

export type Db = typeof db;
/** The `tx` argument of `db.transaction(async (tx) => …)`. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export { schema };
