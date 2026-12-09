/**
 * Applies src/db/pos/setup.sql to the shared E-Footwear database (re-runnable).
 *
 *   npm run pos:setup
 *
 * Needs in .env.local:
 *   POS_ADMIN_DATABASE_URL  owner login (postgres), used only for this setup and for migrations
 *   POS_COMPANY_ID          the E-Footwear company this website belongs to
 *   POS_STORE_CODE          the store whose stock is sold online (default MAIN)
 *   WEB_DB_PASSWORD         password to set for the website login `orvi_web`
 *   POS_ONLINE_PAYMENT_ACCOUNT  E-Footwear account code that receives online (COD) payments (default 1020, Bank)
 *   AI_DB_PASSWORD          optional: password for the read-only "Ask AI" login `orvi_ai` (src/db/pos/ai.sql)
 */
import { readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import pg from "pg";

try {
  loadEnvFile(".env.local");
} catch {
  // variables from the environment
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const { POS_ADMIN_DATABASE_URL: url, POS_COMPANY_ID: company, WEB_DB_PASSWORD: password } = process.env;
const storeCode = process.env.POS_STORE_CODE || "MAIN";
const paymentAccount = process.env.POS_ONLINE_PAYMENT_ACCOUNT || "1020";
if (!/^[A-Za-z0-9-]{1,30}$/.test(paymentAccount)) throw new Error("POS_ONLINE_PAYMENT_ACCOUNT must be an account code");

if (!url) throw new Error("Set POS_ADMIN_DATABASE_URL (the postgres owner connection) in .env.local");
if (!company || !UUID.test(company)) throw new Error("Set POS_COMPANY_ID to the E-Footwear company's id");
if (!password || password.length < 16 || /['\\]/.test(password)) {
  throw new Error("Set WEB_DB_PASSWORD (16+ characters, no quotes or backslashes)");
}
const aiPassword = process.env.AI_DB_PASSWORD;
if (aiPassword && (aiPassword.length < 16 || /['\\]/.test(aiPassword))) {
  throw new Error("AI_DB_PASSWORD must be 16+ characters, no quotes or backslashes");
}

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const { rows: companies } = await client.query("select name from platform.companies where id = $1", [company]);
  if (!companies.length) throw new Error(`No E-Footwear company with id ${company}`);
  const { rows: stores } = await client.query(
    "select id, name from core.stores where company_id = $1 and code = $2 and is_active",
    [company, storeCode],
  );
  if (!stores.length) throw new Error(`Company has no active store with code ${storeCode}`);

  const sql = readFileSync(new URL("../src/db/pos/setup.sql", import.meta.url), "utf8")
    .replaceAll("{{POS_COMPANY_ID}}", company)
    .replaceAll("{{POS_STORE_ID}}", stores[0].id)
    .replaceAll("{{WEB_DB_PASSWORD}}", password)
    .replaceAll("{{POS_ONLINE_PAYMENT_ACCOUNT}}", paymentAccount);

  const { rows: accounts } = await client.query(
    "select name from acct.accounts where company_id = $1 and code = $2 and is_active and is_postable",
    [company, paymentAccount],
  );
  if (!accounts.length) throw new Error(`Company has no active account with code ${paymentAccount}`);

  await client.query("begin");
  // The AI views depend on the web views that setup.sql rebuilds: drop them first (recreated below).
  await client.query("drop schema if exists ai cascade");
  await client.query(sql);
  if (aiPassword) {
    const aiSql = readFileSync(new URL("../src/db/pos/ai.sql", import.meta.url), "utf8").replaceAll(
      "{{AI_DB_PASSWORD}}",
      aiPassword,
    );
    await client.query(aiSql);
  }
  await client.query("commit");
  console.log(`✓ web schema, views and login orvi_web ready for "${companies[0].name}"`);
  console.log(
    aiPassword ? "✓ Ask AI: read-only login orvi_ai and schema ai ready" : "· Ask AI skipped (AI_DB_PASSWORD not set)",
  );
  console.log(
    `  main store: ${stores[0].name} (${storeCode}) · online payments go to: ${paymentAccount} ${accounts[0].name}`,
  );
} catch (err) {
  await client.query("rollback").catch(() => {});
  throw err;
} finally {
  await client.end();
}
