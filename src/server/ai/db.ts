import "server-only";
import { Pool, type QueryConfig, type QueryResult, type QueryResultRow, types } from "pg";

/**
 * The "Ask AI" login (`orvi_ai`, created by src/db/pos/ai.sql): read-only, 5 s per query,
 * Pakistan time zone, and it can only read the views in schema `ai`. Kept apart from the
 * website's pool so nothing the AI runs can use the website's rights.
 */
const globalForAi = globalThis as unknown as { orviAiPool?: Pool };

// Dates and times as Postgres prints them in the session time zone (Asia/Karachi), not JS Dates in UTC.
const RAW = new Set([1082, 1114, 1184]); // date, timestamp, timestamptz
const typeParser = {
  getTypeParser: ((oid: number, format?: "text" | "binary") =>
    RAW.has(oid) ? (v: string) => v : types.getTypeParser(oid, format)) as typeof types.getTypeParser,
};

export function aiPool() {
  const connectionString = process.env.AI_DATABASE_URL;
  if (!connectionString) throw new Error("AI_DATABASE_URL is not set (see README, Ask AI).");
  return (globalForAi.orviAiPool ??= new Pool({
    connectionString,
    max: 3,
    idleTimeoutMillis: 30_000,
    types: typeParser,
    application_name: "orvi-ask-ai",
  }));
}

/**
 * Runs one query inside a READ ONLY transaction that is always rolled back. The extended
 * protocol makes Postgres refuse more than one statement.
 */
export async function readOnlyQuery(text: string, values: unknown[] = []): Promise<QueryResult<QueryResultRow>> {
  const client = await aiPool().connect();
  try {
    await client.query("begin transaction read only");
    await client.query("set local statement_timeout = '5s'");
    // `queryMode` exists in pg 8.11+ but is missing from @types/pg.
    const config = { text, values, queryMode: "extended" } as QueryConfig;
    return await client.query(config);
  } finally {
    await client.query("rollback").catch(() => {});
    client.release();
  }
}
