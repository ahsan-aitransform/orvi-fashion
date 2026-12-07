import "server-only";
import { sql } from "drizzle-orm";
import type { Tx } from "@/db";
import { ActionError } from "@/server/safe-action";

/**
 * Online orders in E-Footwear, through the database functions in src/db/pos/setup.sql
 * (web.reserve_order / web.release_order / web.post_order_sale). Call them inside the order's
 * transaction: if E-Footwear refuses (e.g. not enough stock), the status change rolls back too.
 */

export type Hold = { variantId: string; storeId: string; storeName: string; qty: number };
export type PostedSale = { storeId: string; invoiceId: string; invoiceNo: number };

/** E-Footwear's own messages (RAISE … check_violation) are written for staff; pass them on. */
function rethrowPos(err: unknown): never {
  let e: unknown = err;
  for (let i = 0; i < 4 && e; i++) {
    const pgErr = e as { code?: string; message?: string; cause?: unknown };
    if (pgErr.code === "23514" || pgErr.code === "P0001" || pgErr.code === "42501") {
      const msg = (pgErr.message ?? "").replace(/^insufficient stock: .*/, "Not enough stock in the store.");
      throw new ActionError(`E-Footwear: ${msg.charAt(0).toUpperCase()}${msg.slice(1)}`);
    }
    e = pgErr.cause;
  }
  throw err;
}

async function call<T>(tx: Tx, query: ReturnType<typeof sql>): Promise<T> {
  try {
    const res = await tx.execute(query);
    return (res.rows[0] as { r: T }).r;
  } catch (err) {
    rethrowPos(err);
  }
}

/** Holds the pairs (one store per line: the main store if it has enough, else the store with most). Idempotent. */
export function reserveOrder(tx: Tx, orderNumber: string, lines: { variantId: string; qty: number }[]) {
  return call<Hold[]>(tx, sql`select web.reserve_order(${orderNumber}, ${JSON.stringify(lines)}::jsonb) as r`);
}

/** Releases held pairs (order cancelled or returned before delivery). Returns how many holds were released. */
export function releaseOrder(tx: Tx, orderNumber: string) {
  return call<number>(tx, sql`select web.release_order(${orderNumber}) as r`);
}

/**
 * Posts the delivered order as E-Footwear sales (one invoice per store), paid into the online-payments
 * account. Prices and discounts are whole rupees per pair. Idempotent per order + store.
 */
export function postOrderSale(
  tx: Tx,
  orderNumber: string,
  customer: { name: string; phone: string },
  lines: { variantId: string; storeId: string; qty: number; unitPrice: number; discount: number }[],
) {
  return call<PostedSale[]>(
    tx,
    sql`select web.post_order_sale(${orderNumber}, ${customer.name}, ${customer.phone}, ${JSON.stringify(lines)}::jsonb) as r`,
  );
}

/**
 * Spreads an order-level discount (coupon, paisa) over its lines, as whole rupees per pair (E-Footwear
 * takes per-pair discounts in rupees). Rounds down, so E-Footwear never records more discount than given.
 */
export function perPairDiscounts(items: { lineTotal: number; quantity: number }[], discount: number) {
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  return items.map((i) => {
    if (!discount || !subtotal) return 0;
    const share = (discount * i.lineTotal) / subtotal;
    return Math.max(0, Math.floor(share / i.quantity / 100));
  });
}
