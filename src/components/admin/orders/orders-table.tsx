"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, Loader2, Search, ShoppingCart } from "lucide-react";
import { StatusBadge } from "@/components/orders/order-details";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, formatPrice } from "@/lib/format";
import { COURIER_LABEL, ORDER_FLOW, STATUS_LABEL, type OrderStatus } from "@/lib/orders";
import { formatPkPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type { AdminOrderQuery, AdminOrderRow } from "@/server/queries/admin-orders";

type Props = {
  query: AdminOrderQuery;
  result: { rows: AdminOrderRow[]; total: number; pages: number; byStatus: Partial<Record<OrderStatus, number>> };
};

const TABS: (OrderStatus | "all" | "open")[] = ["open", ...ORDER_FLOW, "cancelled", "returned", "all"];
const tabLabel = (t: (typeof TABS)[number]) => (t === "all" ? "All" : t === "open" ? "To do" : STATUS_LABEL[t]);

export function OrdersTable({ query, result }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [navigating, startNav] = useTransition();
  const [search, setSearch] = useState(query.q);

  function setParams(next: Record<string, string | number | null>, resetPage = true) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === "" || v === "all") sp.delete(k);
      else sp.set(k, String(v));
    }
    if (resetPage) sp.delete("page");
    startNav(() => router.push(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false }));
  }

  useEffect(() => {
    if (search.trim() === query.q) return;
    const t = setTimeout(() => setParams({ q: search.trim() }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the typed text should trigger this
  }, [search]);

  const count = (t: (typeof TABS)[number]) => {
    const b = result.byStatus;
    if (t === "all") return Object.values(b).reduce((n, x) => n + (x ?? 0), 0);
    if (t === "open")
      return (b.pending ?? 0) + (b.confirmed ?? 0) + (b.packed ?? 0) + (b.shipped ?? 0) + (b.out_for_delivery ?? 0);
    return b[t] ?? 0;
  };

  const columns = useMemo<ColumnDef<AdminOrderRow>[]>(
    () => [
      {
        id: "order",
        header: "Order",
        cell: ({ row: { original: o } }) => (
          <Link href={`/admin/orders/${o.orderNumber}`} className="font-medium hover:text-gold-text">
            {o.orderNumber}
            <span className="block text-xs font-normal text-muted-foreground">{formatDateTime(o.createdAt)}</span>
          </Link>
        ),
      },
      {
        id: "customer",
        header: "Customer",
        cell: ({ row: { original: o } }) => (
          <span className="block min-w-36">
            {o.name}
            <span className="block text-xs text-muted-foreground">
              {formatPkPhone(o.phone)} · {o.city}
            </span>
          </span>
        ),
      },
      { id: "status", header: "Status", cell: ({ row: { original: o } }) => <StatusBadge status={o.status} /> },
      {
        id: "tracking",
        header: "Tracking",
        cell: ({ row: { original: o } }) =>
          o.trackingNumber ? (
            <span className="text-sm">
              {o.trackingNumber}
              <span className="block text-xs text-muted-foreground">{o.courier ? COURIER_LABEL[o.courier] : ""}</span>
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">—</span>
          ),
      },
      {
        id: "total",
        header: () => <span className="block text-right">Total</span>,
        cell: ({ row: { original: o } }) => (
          <span className="block text-right tabular-nums">
            {formatPrice(o.total)}
            <span className="block text-xs text-muted-foreground">
              {o.items} {o.items === 1 ? "item" : "items"}
            </span>
          </span>
        ),
      },
    ],
    [],
  );

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table manages its own memoisation
  const table = useReactTable({
    data: result.rows,
    columns,
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    pageCount: result.pages,
  });

  const from = result.total === 0 ? 0 : (query.page - 1) * query.size + 1;
  const to = Math.min(result.total, query.page * query.size);

  return (
    <div className="grid gap-4">
      <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Order status">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={query.status === t}
            onClick={() => setParams({ status: t })}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition-colors",
              query.status === t ? "bg-navy text-ivory" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {tabLabel(t)}
            <span
              className={cn(
                "rounded-full px-1.5 text-xs tabular-nums",
                query.status === t ? "bg-ivory/15" : "bg-muted",
              )}
            >
              {count(t)}
            </span>
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative max-w-md flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order number, name, phone, city or tracking"
            aria-label="Search orders"
            className="h-10 rounded-full bg-card pl-9"
          />
        </div>
        {navigating && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Loading" />}
      </div>

      <div
        className={cn(
          "overflow-x-auto rounded-2xl bg-card shadow-soft ring-1 ring-border transition-opacity",
          navigating && "opacity-60",
        )}
      >
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((h) => (
                  <TableHead
                    key={h.id}
                    className={cn(
                      h.column.id === "order" && "pl-5",
                      h.column.id === "total" && "pr-5",
                      h.column.id === "tracking" && "hidden md:table-cell",
                    )}
                  >
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                className="cursor-pointer"
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("a")) return;
                  router.push(`/admin/orders/${row.original.orderNumber}`);
                }}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className={cn(
                      cell.column.id === "order" && "pl-5",
                      cell.column.id === "total" && "pr-5",
                      cell.column.id === "tracking" && "hidden md:table-cell",
                    )}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {result.rows.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <ShoppingCart className="size-8 text-gold-text" aria-hidden />
            <p className="font-medium">{query.q || query.status !== "all" ? "No orders here" : "No orders yet"}</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              {query.q ? "Try a different search." : "New orders from the store appear here as soon as they’re placed."}
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <p>{result.total === 0 ? "0 orders" : `${from}–${to} of ${result.total} orders`}</p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="rounded-full"
            disabled={query.page <= 1 || navigating}
            onClick={() => setParams({ page: query.page - 1 }, false)}
            aria-label="Previous page"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Button>
          <span className="tabular-nums">
            {query.page} / {result.pages}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="rounded-full"
            disabled={query.page >= result.pages || navigating}
            onClick={() => setParams({ page: query.page + 1 }, false)}
            aria-label="Next page"
          >
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      </div>
    </div>
  );
}
