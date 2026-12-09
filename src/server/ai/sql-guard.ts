/**
 * Checks SQL written by the model before it runs. This is the second line of defence: the
 * database login itself is read-only and can only see schema `ai` (src/db/pos/ai.sql).
 *
 * Allowed: one SELECT (or WITH … SELECT) over the ai views. The query is wrapped as a sub-query
 * with a row limit, so it can't be anything but a read even if a check here missed something.
 */

export const MAX_SQL_ROWS = 500;

const WRITE_WORDS =
  /\b(insert|update|delete|merge|upsert|drop|alter|create|grant|revoke|truncate|copy|call|execute|prepare|deallocate|listen|notify|unlisten|lock|vacuum|cluster|reindex|refresh|discard|reset|security|into)\b/;
const BLOCKED_NAMES =
  /\b(pg_\w+|information_schema|current_setting|set_config|dblink\w*|lo_\w+|\w+_to_xml\w*|query_to_\w+|txid_\w+|version|inet_\w+)\b/;

/** SQL with comments and string literals removed, quoted identifiers unquoted: what we scan. */
function scannable(sql: string) {
  return sql
    .replace(/--[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\$(\w*)\$[\s\S]*?\$\1\$/g, " '' ")
    .replace(/'(?:[^']|'')*'/g, " '' ")
    .replace(/"((?:[^"]|"")*)"/g, (_, name: string) => ` ${name.replace(/""/g, '"')} `)
    .toLowerCase();
}

export type SqlCheck = { ok: true; sql: string } | { ok: false; error: string };

export function checkSql(input: string): SqlCheck {
  const sql = input.trim().replace(/;+\s*$/, "");
  if (!sql) return { ok: false, error: "Empty query." };
  if (sql.length > 4000) return { ok: false, error: "Query too long (max 4000 characters)." };

  const scan = scannable(sql);
  if (scan.includes(";")) return { ok: false, error: "Only one query at a time (no ';')." };
  if (!/^\s*(select|with)\b/.test(scan)) return { ok: false, error: "Only SELECT queries are allowed." };
  const write = scan.match(WRITE_WORDS);
  if (write) return { ok: false, error: `Not allowed: "${write[1]}". This tool can only read data.` };
  const name = scan.match(BLOCKED_NAMES);
  if (name) {
    return {
      ok: false,
      error: `Not allowed: "${name[1]}". Use only the views from list_tables / describe_table.`,
    };
  }
  return { ok: true, sql: `select * from (\n${sql}\n) as ai_result limit ${MAX_SQL_ROWS + 1}` };
}
