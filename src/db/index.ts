import "server-only";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

/**
 * Neon over WebSockets (Node 22+ has a global WebSocket). The WebSocket driver, unlike neon-http,
 * supports interactive transactions, which checkout and stock moves rely on.
 *
 * One pool per server instance; cached on globalThis so dev hot reloads don't open new pools.
 */
const globalForDb = globalThis as unknown as { orviPool?: Pool };

function getPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
  return (globalForDb.orviPool ??= new Pool({ connectionString }));
}

export const db = drizzle({ client: getPool(), schema });

export type Db = typeof db;
/** The `tx` argument of `db.transaction(async (tx) => …)`. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export { schema };
