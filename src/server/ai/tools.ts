import "server-only";
import type OpenAI from "openai";
import { readOnlyQuery } from "./db";
import { maskPii } from "./mask";
import { checkSql, MAX_SQL_ROWS } from "./sql-guard";

/**
 * The tools the model can call, plus the schema overview for its instructions. The table list and columns are read live from the
 * database (only what the `orvi_ai` login is allowed to see), so nothing here needs updating
 * after a migration: change src/db/pos/ai.sql (views + COMMENTs) instead.
 */
export const AI_TOOLS: OpenAI.Chat.Completions.ChatCompletionFunctionTool[] = [
  {
    type: "function",
    function: {
      name: "describe_table",
      description:
        'Details of one table: what each column means, links to other tables ("-> table.column") and 3 sample rows. Use it when the column list is not enough, e.g. to see allowed status values.',
      parameters: {
        type: "object",
        properties: { table: { type: "string", description: "Table name from list_tables, e.g. orders" } },
        required: ["table"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "run_sql",
      description: `Run ONE read-only PostgreSQL SELECT on the tables listed in your instructions and get the rows (up to ${MAX_SQL_ROWS}; you see the first 50). Aggregate in SQL (sum, count, group by) instead of fetching many rows. If it fails you get the database error: fix the query and try again.`,
      parameters: {
        type: "object",
        properties: { sql: { type: "string", description: "A single SELECT or WITH … SELECT query." } },
        required: ["sql"],
        additionalProperties: false,
      },
    },
  },
];

export type ToolName = "list_tables" | "describe_table" | "run_sql";

/** What the UI and the log keep about one tool call. */
export type AiStep = {
  tool: string;
  input: Record<string, unknown>;
  ok: boolean;
  rows?: number;
  ms: number;
  error?: string;
  /** run_sql only: the first rows, for "How I got this". */
  preview?: { columns: string[]; rows: unknown[][] };
};

const ROWS_TO_MODEL = 50;
const MAX_CELL = 200;
const MAX_RESULT_CHARS = 12_000;

const cache = new Map<string, { at: number; value: string }>();
async function cached(key: string, load: () => Promise<string>) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.value;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}

const cell = (v: unknown) => {
  if (v === null || v === undefined) return null;
  if (typeof v === "string") return v.length > MAX_CELL ? `${v.slice(0, MAX_CELL)}…` : v;
  if (typeof v === "number" || typeof v === "boolean") return v;
  return JSON.stringify(v);
};

/** Result text for the model: masked and size-capped. */
const forModel = (value: unknown) => {
  const text = maskPii(JSON.stringify(value));
  return text.length > MAX_RESULT_CHARS ? `${text.slice(0, MAX_RESULT_CHARS)}… (cut)` : text;
};

/**
 * Compact map of everything the AI login can read (business rules, tables, column names and
 * types), read live from the database and put in the system prompt. Giving it up front saves
 * the model a round-trip per table, which matters on free tiers that limit tokens per minute.
 */
export async function schemaOverview() {
  return cached("overview", async () => {
    const { rows } = await readOnlyQuery(
      `select c.relname as table, obj_description(c.oid, 'pg_class') as about,
              string_agg(a.attname || ' ' || format_type(a.atttypid, a.atttypmod), ', ' order by a.attnum) as columns
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
       where n.nspname = 'ai' and c.relkind in ('v', 'r', 'm') and has_table_privilege(c.oid, 'select')
       group by c.oid, c.relname
       order by c.relname`,
    );
    const {
      rows: [schema],
    } = await readOnlyQuery(
      `select obj_description(oid, 'pg_namespace') as rules from pg_namespace where nspname = 'ai'`,
    );
    const short = (t: string) =>
      t.replace(/character varying(\(\d+\))?/g, "text").replace(/timestamp with time zone/g, "timestamptz");
    const tables = rows.map((r) => `- ${r.table}${r.about ? ` (${r.about})` : ""}: ${short(r.columns)}`);
    return `Business rules: ${schema?.rules ?? ""}\n\nTables:\n${tables.join("\n")}`;
  });
}

async function describeTable(table: string) {
  const name = table.trim().toLowerCase().replace(/^ai\./, "");
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(name)) throw new Error("Unknown table name.");
  return cached(`table:${name}`, async () => {
    const { rows: columns } = await readOnlyQuery(
      `select a.attname as column, format_type(a.atttypid, a.atttypmod) as type,
              col_description(c.oid, a.attnum) as about
       from pg_attribute a
       join pg_class c on c.oid = a.attrelid
       join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'ai' and c.relname = $1 and a.attnum > 0 and not a.attisdropped
         and has_table_privilege(c.oid, 'select')
       order by a.attnum`,
      [name],
    );
    if (!columns.length) throw new Error(`No table "${name}". Use one of the tables listed in your instructions.`);
    const sample = await readOnlyQuery(`select * from ai."${name}" limit 3`);
    return forModel({
      table: name,
      columns: columns.map((c) => (c.about ? c : { column: c.column, type: c.type })),
      sample_rows: sample.rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, cell(v)]))),
    });
  });
}

async function runSql(sql: string) {
  const check = checkSql(sql);
  if (!check.ok) throw new Error(check.error);
  const res = await readOnlyQuery(check.sql);
  const columns = res.fields.map((f) => f.name);
  const truncated = res.rows.length > MAX_SQL_ROWS;
  const all = res.rows.slice(0, MAX_SQL_ROWS).map((r) => columns.map((c) => cell(r[c])));
  return {
    columns,
    rows: all,
    text: forModel({
      columns,
      rows: all.slice(0, ROWS_TO_MODEL),
      row_count: truncated ? `more than ${MAX_SQL_ROWS}` : all.length,
      ...(all.length > ROWS_TO_MODEL
        ? { note: `Only the first ${ROWS_TO_MODEL} rows are shown: aggregate or add LIMIT.` }
        : {}),
    }),
  };
}

/** Runs one tool call. Never throws: errors go back to the model as text so it can fix them. */
export async function runTool(name: string, rawArgs: string): Promise<{ result: string; step: AiStep }> {
  const started = Date.now();
  let input: Record<string, unknown> = {};
  try {
    input = rawArgs ? (JSON.parse(rawArgs) as Record<string, unknown>) : {};
    if (typeof input !== "object" || input === null || Array.isArray(input)) throw new Error("bad arguments");
  } catch {
    const error = "Arguments were not valid JSON.";
    return {
      result: `Error: ${error}`,
      step: { tool: name, input: { raw: rawArgs.slice(0, 500) }, ok: false, ms: 0, error },
    };
  }
  try {
    if (name === "list_tables") {
      return { result: await schemaOverview(), step: { tool: name, input, ok: true, ms: Date.now() - started } };
    }
    if (name === "describe_table") {
      return {
        result: await describeTable(String(input.table ?? "")),
        step: { tool: name, input, ok: true, ms: Date.now() - started },
      };
    }
    if (name === "run_sql") {
      const r = await runSql(String(input.sql ?? ""));
      return {
        result: r.text,
        step: {
          tool: name,
          input,
          ok: true,
          rows: r.rows.length,
          ms: Date.now() - started,
          preview: {
            columns: r.columns,
            rows: r.rows.slice(0, 20).map((row) => row.map((v) => (typeof v === "string" ? maskPii(v) : v))),
          },
        },
      };
    }
    throw new Error(`Unknown tool "${name}". Use describe_table or run_sql.`);
  } catch (e) {
    const error = maskPii(e instanceof Error ? e.message : String(e)).slice(0, 500);
    return { result: `Error: ${error}`, step: { tool: name, input, ok: false, ms: Date.now() - started, error } };
  }
}
