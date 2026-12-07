import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Info } from "lucide-react";
import { StatusBadge } from "@/components/orders/order-details";
import { formatPrice } from "@/lib/format";
import { POS_NAME } from "@/lib/catalog-source";
import { cn } from "@/lib/utils";
import type { ProductStock } from "@/server/queries/admin-products";

const card = "rounded-2xl bg-card p-5 shadow-soft ring-1 ring-border sm:p-6";
const title = "mb-4 text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase";

/** Read-only stock of one product, per size and store. Stock is changed in E-Footwear, never here. */
export function ProductStockView({ product: p }: { product: ProductStock }) {
  const totals = p.stores.map((s) => p.variants.reduce((n, v) => n + (v.byStore[s.id]?.stock ?? 0), 0));
  const grand = p.variants.reduce((n, v) => n + v.stockTotal, 0);
  const heldTotal = p.variants.reduce((n, v) => n + v.stores.reduce((m, s) => m + s.held, 0), 0);
  const prices = new Set(p.variants.map((v) => v.price));

  return (
    <div className="grid gap-6">
      <section className={cn(card, "flex flex-wrap items-center gap-5")}>
        <Image
          src={p.image ?? "/images/products/placeholder.svg"}
          alt=""
          width={88}
          height={88}
          className="size-22 rounded-xl bg-muted object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">
            {p.code ? `${p.code} · ` : ""}
            {p.brand}
            {p.category ? ` · ${p.category.name}` : ""}
          </p>
          <p className="mt-1 text-lg font-medium">{p.name}</p>
          <p className="mt-1 text-sm text-muted-foreground tabular-nums">
            {prices.size > 1 ? `From ${formatPrice(p.price)} (price differs by size)` : formatPrice(p.price)}
            {" · "}
            {p.isActive ? "On the website" : "Hidden (not active in E-Footwear or no price)"}
          </p>
        </div>
        <dl className="flex gap-6 text-sm">
          <div>
            <dt className="text-muted-foreground">Available online</dt>
            <dd className="text-2xl font-semibold tabular-nums">{grand}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Held for orders</dt>
            <dd className="text-2xl font-semibold tabular-nums">{heldTotal}</dd>
          </div>
        </dl>
        <Link
          href={`/product/${p.slug}`}
          target="_blank"
          className="inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm hover:border-gold"
        >
          <ExternalLink className="size-4" aria-hidden /> View on store
        </Link>
      </section>

      <p className="flex items-start gap-2 rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        Stock is managed in {POS_NAME} (purchases, transfers, adjustments). This page only shows it. Numbers are pairs
        that can be sold online: on the shelf minus pairs held for confirmed online orders.
      </p>

      <section className={card}>
        <h2 className={title}>Stock by size and store</h2>
        {p.variants.length === 0 ? (
          <p className="text-sm text-muted-foreground">This product has no active sizes in {POS_NAME}.</p>
        ) : (
          <div className="-mx-5 overflow-x-auto sm:-mx-6">
            <table className="w-full min-w-[32rem] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 pl-5 font-medium sm:pl-6">Size</th>
                  <th className="py-2 font-medium">Barcode</th>
                  <th className="py-2 text-right font-medium">Price</th>
                  {p.stores.map((s) => (
                    <th key={s.id} className="py-2 pl-4 text-right font-medium">
                      {s.name}
                      {s.isPrimary && <span className="block text-[0.65rem] font-normal">main</span>}
                    </th>
                  ))}
                  <th className="py-2 pr-5 pl-4 text-right font-medium sm:pr-6">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {p.variants.map((v) => (
                  <tr key={v.id}>
                    <td className="py-2.5 pl-5 font-medium sm:pl-6">
                      {v.size}
                      <span className="block text-xs font-normal text-muted-foreground">{v.color}</span>
                    </td>
                    <td className="py-2.5 text-xs text-muted-foreground">{v.sku}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatPrice(v.price)}</td>
                    {p.stores.map((s) => {
                      const c = v.byStore[s.id];
                      return (
                        <td key={s.id} className="py-2.5 pl-4 text-right tabular-nums">
                          {c ? (
                            <>
                              <span className={cn(c.stock === 0 && "text-muted-foreground/60")}>{c.stock}</span>
                              {c.held > 0 && (
                                <span className="block text-[0.7rem] text-gold-text">
                                  {c.onHand} on shelf · {c.held} held
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-muted-foreground/60">–</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-2.5 pr-5 pl-4 text-right sm:pr-6">
                      <StockLevel stock={v.stockTotal} low={v.lowStockThreshold} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t font-medium">
                  <td className="py-2.5 pl-5 sm:pl-6" colSpan={3}>
                    Total
                  </td>
                  {totals.map((t, i) => (
                    <td key={p.stores[i].id} className="py-2.5 pl-4 text-right tabular-nums">
                      {t}
                    </td>
                  ))}
                  <td className="py-2.5 pr-5 pl-4 text-right tabular-nums sm:pr-6">{grand}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className={title}>Held for online orders</h2>
        {p.holds.length === 0 ? (
          <p className="text-sm text-muted-foreground">No confirmed online orders are holding this product.</p>
        ) : (
          <ul className="divide-y text-sm">
            {p.holds.map((h, i) => (
              <li key={i} className="flex flex-wrap items-center gap-3 py-2.5">
                <Link href={`/admin/orders/${h.orderNumber}`} className="font-medium hover:text-gold-text">
                  {h.orderNumber}
                </Link>
                <StatusBadge status={h.status} />
                <span className="flex-1 text-muted-foreground">
                  {h.quantity} × size {h.size} · {h.color}
                </span>
                {h.storeName && <span className="rounded-full border px-2 py-0.5 text-xs">{h.storeName}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function StockLevel({ stock, low }: { stock: number; low: number }) {
  const label = stock === 0 ? "Sold out" : stock <= low ? "Low" : null;
  return (
    <span className="inline-flex items-center justify-end gap-2 tabular-nums">
      {label && (
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase",
            stock === 0 ? "bg-sale/15 text-sale" : "bg-gold/20 text-gold-text",
          )}
        >
          {label}
        </span>
      )}
      <span className="font-medium">{stock}</span>
    </span>
  );
}
