import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Package } from "lucide-react";
import { StatusBadge } from "@/components/orders/order-details";
import { formatDate, formatPrice } from "@/lib/format";
import { listMyOrders } from "@/server/queries/orders";

/** Order history on /account (server-paginated with ?page=). */
export async function MyOrders({ userId, page }: { userId: string; page: number }) {
  const { rows, total, pages } = await listMyOrders(userId, page);

  return (
    <section id="orders" aria-labelledby="orders-title" className="scroll-mt-28">
      <h2 id="orders-title" className="font-display text-2xl">
        Your orders {total > 0 && <span className="text-base text-muted-foreground">({total})</span>}
      </h2>
      {rows.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-[1.75rem] border border-dashed p-10 text-center">
          <Package className="size-8 text-gold-text" aria-hidden />
          <p className="mt-4 font-medium">No orders yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Orders you place while signed in will appear here.</p>
          <Link href="/shop" className="mt-5 text-sm text-gold-text underline-offset-4 hover:underline">
            Start shopping
          </Link>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3">
          {rows.map((o) => {
            const qty = o.items.reduce((n, i) => n + i.quantity, 0);
            return (
              <li key={o.id}>
                <Link
                  href={`/account/orders/${o.orderNumber}`}
                  prefetch={false}
                  className="flex items-center gap-4 rounded-[1.5rem] bg-card p-4 ring-1 ring-border transition-colors hover:ring-gold sm:p-5"
                >
                  <span className="flex -space-x-4">
                    {o.items.slice(0, 3).map((i) => (
                      <Image
                        key={i.id}
                        src={i.image ?? "/images/products/placeholder.svg"}
                        alt=""
                        width={48}
                        height={48}
                        className="size-12 rounded-xl bg-background ring-2 ring-card"
                      />
                    ))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{o.orderNumber}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(o.createdAt)} · {qty} {qty === 1 ? "item" : "items"} · {formatPrice(o.total)}
                    </span>
                  </span>
                  <StatusBadge status={o.status} className="hidden sm:inline-flex" />
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Order pages" className="mt-6 flex items-center justify-center gap-4 text-sm">
          {page > 1 && (
            <Link
              href={`/account?page=${page - 1}#orders`}
              prefetch={false}
              className="underline-offset-4 hover:underline"
            >
              Newer
            </Link>
          )}
          <span className="text-muted-foreground">
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link
              href={`/account?page=${page + 1}#orders`}
              prefetch={false}
              className="underline-offset-4 hover:underline"
            >
              Older
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
