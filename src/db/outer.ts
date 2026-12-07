import { getTableName, sql, type Column } from "drizzle-orm";

/**
 * A fully qualified reference ("web"."orders"."id") to a column of the OUTER query, for correlated
 * sub-queries written with sql``. Drizzle leaves column names unqualified when a select reads one table,
 * so `${orders.id}` inside `(select … from order_items where order_id = ${orders.id})` would silently
 * mean order_items.id. Not for relational (db.query) sub-queries, which alias the table.
 */
export function outer(column: Column) {
  const table = getTableName(column.table).replaceAll('"', '""');
  return sql.raw(`"web"."${table}"."${column.name.replaceAll('"', '""')}"`);
}
