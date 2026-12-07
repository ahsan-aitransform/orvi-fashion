import "server-only";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { coupons, productImages, productVariants, storeSettings, type Coupon } from "@/db/schema";

/**
 * Server-side pricing: the only place cart totals are computed for real. The browser's cart is a
 * list of (variantId, quantity); names, prices, stock, coupon and delivery fee all come from here.
 */
export const MAX_QTY_PER_LINE = 10;
export const MAX_LINES = 30;

export type CartInputLine = { variantId: string; quantity: number };

export type PricedLine = {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  image: string;
  size: string;
  color: string;
  sku: string;
  /** Paisa. */
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  stock: number;
  /** Why this line can't be ordered as is (null when fine). */
  problem: null | "unavailable" | "out_of_stock" | "insufficient_stock";
};

export type Quote = {
  lines: PricedLine[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  freeDeliveryThreshold: number;
  coupon: { id: string; code: string; description: string | null } | null;
  /** Set when a code was given but can't be used (shown next to the coupon field). */
  couponError: string | null;
};

type Exec = typeof db | Tx;

/** Merge duplicate variants and clamp quantities. */
export function normaliseLines(lines: CartInputLine[]) {
  const merged = new Map<string, number>();
  for (const l of lines.slice(0, MAX_LINES)) {
    merged.set(l.variantId, Math.min(MAX_QTY_PER_LINE, (merged.get(l.variantId) ?? 0) + Math.max(1, l.quantity)));
  }
  return [...merged].map(([variantId, quantity]) => ({ variantId, quantity }));
}

export async function loadLines(exec: Exec, input: CartInputLine[]): Promise<PricedLine[]> {
  const lines = normaliseLines(input);
  if (!lines.length) return [];
  const rows = await exec.query.productVariants.findMany({
    where: inArray(
      productVariants.id,
      lines.map((l) => l.variantId),
    ),
    with: {
      product: {
        columns: { id: true, slug: true, name: true, price: true, isActive: true },
        with: { images: { columns: { url: true }, orderBy: [asc(productImages.sortOrder)], limit: 1 } },
      },
    },
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return lines.flatMap(({ variantId, quantity }) => {
    const v = byId.get(variantId);
    if (!v) return []; // deleted variant: silently dropped from the cart
    // E-Footwear prices each size separately.
    const unitPrice = v.price;
    const problem: PricedLine["problem"] =
      !v.isActive || !v.product.isActive
        ? "unavailable"
        : v.stock <= 0
          ? "out_of_stock"
          : v.stock < quantity
            ? "insufficient_stock"
            : null;
    return [
      {
        variantId,
        productId: v.product.id,
        slug: v.product.slug,
        name: v.product.name,
        image: v.product.images[0]?.url ?? "/images/products/placeholder.svg",
        size: v.size,
        color: v.color,
        sku: v.sku,
        unitPrice,
        quantity,
        lineTotal: unitPrice * quantity,
        stock: Math.max(0, v.stock),
        problem,
      },
    ];
  });
}

export function couponProblem(c: Coupon | undefined, subtotal: number, now = new Date()): string | null {
  if (!c || !c.isActive) return "That code isn’t valid.";
  if (c.startsAt && c.startsAt > now) return "That code isn’t active yet.";
  if (c.expiresAt && c.expiresAt <= now) return "That code has expired.";
  if (c.usageLimit !== null && c.usedCount >= c.usageLimit) return "That code has been fully used.";
  if (subtotal < c.minOrder) {
    return `Add Rs ${Math.ceil((c.minOrder - subtotal) / 100).toLocaleString("en-PK")} more to use this code.`;
  }
  return null;
}

export function couponDiscount(c: Coupon, subtotal: number) {
  const raw = c.type === "percent" ? Math.round((subtotal * c.value) / 100) : c.value;
  const capped = c.maxDiscount !== null ? Math.min(raw, c.maxDiscount) : raw;
  return Math.max(0, Math.min(capped, subtotal));
}

/**
 * Prices a cart. Pass a transaction and `lockCoupon` when placing an order so the coupon row is
 * locked until commit (usage limits can't be overshot by concurrent checkouts).
 */
export async function priceCart(
  exec: Exec,
  input: CartInputLine[],
  couponCode: string | null | undefined,
  opts: { lockCoupon?: boolean } = {},
): Promise<Quote> {
  const [lines, [settings]] = await Promise.all([
    loadLines(exec, input),
    exec
      .select({ fee: storeSettings.deliveryFee, threshold: storeSettings.freeDeliveryThreshold })
      .from(storeSettings)
      .where(eq(storeSettings.id, 1)),
  ]);
  const fee = settings?.fee ?? 25000;
  const threshold = settings?.threshold ?? 500000;
  const orderable = lines.filter((l) => l.problem === null);
  const subtotal = orderable.reduce((sum, l) => sum + l.lineTotal, 0);

  let coupon: Quote["coupon"] = null;
  let couponError: string | null = null;
  let discount = 0;
  const code = couponCode?.trim().toUpperCase();
  if (code) {
    const q = exec.select().from(coupons).where(eq(coupons.code, code));
    const [row] = opts.lockCoupon ? await q.for("update") : await q;
    couponError = couponProblem(row, subtotal);
    if (!couponError && row) {
      discount = couponDiscount(row, subtotal);
      coupon = { id: row.id, code: row.code, description: row.description };
    }
  }

  const afterDiscount = subtotal - discount;
  const deliveryFee = subtotal === 0 || afterDiscount >= threshold ? 0 : fee;
  return {
    lines,
    subtotal,
    discount,
    deliveryFee,
    total: afterDiscount + deliveryFee,
    freeDeliveryThreshold: threshold,
    coupon,
    couponError,
  };
}

/** Records one use of a coupon (inside the order transaction, after priceCart locked it). */
export function recordCouponUse(tx: Tx, couponId: string) {
  return tx
    .update(coupons)
    .set({ usedCount: sql`${coupons.usedCount} + 1` })
    .where(eq(coupons.id, couponId));
}
