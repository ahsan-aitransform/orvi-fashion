"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, Search, ShieldAlert, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { customerRisk } from "@/lib/customers";
import { formatDate, formatPrice } from "@/lib/format";
import { formatPkPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import type {
  AdminCustomerQuery,
  AdminCustomerRow,
  CustomerFilter,
  CustomerSort,
  CustomerTabCounts,
} from "@/server/queries/admin-customers";
import { TagPills } from "./customer-badges";

type Props = {
  query: AdminCustomerQuery;
  result: { rows: AdminCustomerRow[]; total: number; pages: number; tabs: CustomerTabCounts };
};

const TABS: { id: CustomerFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "repeat", label: "Repeat" },
  { id: "watch", label: "Watch (COD risk)" },
  { id: "registered", label: "Have an account" },
];

const SORTS: { id: CustomerSort; label: string }[] = [
  { id: "recent", label: "Last order" },
  { id: "spent", label: "Most spent" },
  { id: "orders", label: "Most orders" },
  { id: "name", label: "Name" },
];

export function CustomersTable({ query, result }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [navigating, startNav] = useTransition();
  const [search, setSearch] = useState(query.q);

  function setParams(next: Record<string, string | number | null>, resetPage = true) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === "" || v === "all" || (k === "sort" && v === "recent")) sp.delete(k);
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

  const from = result.total === 0 ? 0 : (query.page - 1) * query.size + 1;
  const to = Math.min(result.total, query.page * query.size);

  return (
    <div className="grid gap-4">
      <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Customer filter">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={query.filter === t.id}
            onClick={() => setParams({ filter: t.id })}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition-colors",
              query.filter === t.id
                ? "bg-navy text-ivory"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {t.label}
            <span
              className={cn(
                "rounded-full px-1.5 text-xs tabular-nums",
                query.filter === t.id ? "bg-ivory/15" : "bg-muted",
              )}
            >
              {result.tabs[t.id]}
            </span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative max-w-md min-w-60 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, phone, email, city or tag"
            aria-label="Search customers"
            className="h-10 rounded-full bg-card pl-9"
          />
        </div>
        <Select value={query.sort} onValueChange={(v) => setParams({ sort: v })}>
          <SelectTrigger className="h-10 w-44 rounded-full bg-card" aria-label="Sort customers">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORTS.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                Sort: {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
            <TableRow>
              <TableHead className="pl-5">Customer</TableHead>
              <TableHead className="hidden md:table-cell">City</TableHead>
              <TableHead className="text-right">Orders</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Delivered value</TableHead>
              <TableHead className="hidden pr-5 text-right lg:table-cell">Last order</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.rows.map((c) => {
              const risk = customerRisk(c);
              return (
                <TableRow
                  key={c.id}
                  className="cursor-pointer"
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest("a")) return;
                    router.push(`/admin/customers/${c.id}`);
                  }}
                >
                  <TableCell className="pl-5">
                    <Link
                      href={`/admin/customers/${c.id}`}
                      className="flex items-center gap-1.5 font-medium hover:text-gold-text"
                    >
                      {c.name}
                      {risk?.level === "high" && (
                        <ShieldAlert className="size-4 text-sale" aria-label="High COD risk" />
                      )}
                      {risk?.level === "watch" && (
                        <AlertTriangle className="size-4 text-gold-text" aria-label="Watch: COD risk" />
                      )}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {formatPkPhone(c.phone)}
                      {c.email ? ` · ${c.email}` : ""}
                    </span>
                    <TagPills tags={c.tags} className="mt-1" />
                  </TableCell>
                  <TableCell className="hidden text-sm md:table-cell">{c.city ?? "–"}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {c.orderCount}
                    <span className="block text-xs text-muted-foreground">
                      {c.delivered} delivered
                      {c.returned + c.cancelled > 0 && (
                        <span className="text-sale"> · {c.returned + c.cancelled} failed</span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">
                    {formatPrice(c.totalSpent)}
                  </TableCell>
                  <TableCell className="hidden pr-5 text-right text-sm text-muted-foreground lg:table-cell">
                    {c.lastOrderAt ? formatDate(c.lastOrderAt) : "–"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {result.rows.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <Users className="size-8 text-gold-text" aria-hidden />
            <p className="font-medium">
              {query.q || query.filter !== "all" ? "No customers here" : "No customers yet"}
            </p>
            <p className="max-w-sm text-sm text-muted-foreground">
              {query.q
                ? "Try a different search."
                : "Everyone who places an order appears here, grouped by phone number."}
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <p>{result.total === 0 ? "0 customers" : `${from}–${to} of ${result.total} customers`}</p>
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
