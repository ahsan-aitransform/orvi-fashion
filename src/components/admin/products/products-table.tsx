"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
} from "@tanstack/react-table";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { deleteProducts, setProductsActive } from "@/server/actions/products";
import type { AdminProductQuery, AdminProductRow, AdminProductSort } from "@/server/queries/admin-products";

type Props = {
  query: AdminProductQuery;
  result: { rows: AdminProductRow[]; total: number; pages: number };
  categories: { id: string; name: string; slug: string }[];
  /** Catalogue managed in E-Footwear: no editing, hiding, deleting or selecting here. */
  readOnly?: boolean;
};

const STATUS_OPTIONS = [
  { value: "all", label: "All products" },
  { value: "active", label: "Live" },
  { value: "draft", label: "Hidden" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
];

export function ProductsTable({ query, result, categories, readOnly = false }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [navigating, startNav] = useTransition();
  const [acting, startAction] = useTransition();
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [confirm, setConfirm] = useState<{ ids: string[]; label: string } | null>(null);
  const [search, setSearch] = useState(query.q);

  // URL is the table state (server-side pagination, sorting and filtering).
  function setParams(next: Record<string, string | number | null>, resetPage = true) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === "" || v === "all") sp.delete(k);
      else sp.set(k, String(v));
    }
    if (resetPage) sp.delete("page");
    setSelection({});
    startNav(() => router.push(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false }));
  }

  // Debounced search box.
  useEffect(() => {
    if (search.trim() === query.q) return;
    const t = setTimeout(() => setParams({ q: search.trim() }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the typed text should trigger this
  }, [search]);

  function sortBy(col: AdminProductSort) {
    const dir = query.sort === col ? (query.dir === "asc" ? "desc" : "asc") : col === "name" ? "asc" : "desc";
    setParams({ sort: col, dir });
  }

  function run(label: string, fn: () => Promise<{ ok: boolean; error?: string }>) {
    startAction(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(label);
        setSelection({});
        setConfirm(null);
        router.refresh();
      } else toast.error(r.error ?? "Something went wrong.");
    });
  }

  const columns = useMemo<ColumnDef<AdminProductRow>[]>(() => {
    const sortHeader = (label: string, col: AdminProductSort, align?: "right") => (
      <button
        type="button"
        onClick={() => sortBy(col)}
        className={cn("inline-flex items-center gap-1 hover:text-foreground", align === "right" && "ml-auto")}
        aria-label={`Sort by ${label}`}
      >
        {label}
        {query.sort === col ? (
          query.dir === "asc" ? (
            <ArrowUp className="size-3.5" aria-hidden />
          ) : (
            <ArrowDown className="size-3.5" aria-hidden />
          )
        ) : (
          <ArrowUpDown className="size-3.5 opacity-40" aria-hidden />
        )}
      </button>
    );
    const cols: ColumnDef<AdminProductRow>[] = [
      {
        id: "select",
        header: ({ table }) => (
          <Checkbox
            aria-label="Select all on this page"
            checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
            onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            aria-label={`Select ${row.original.name}`}
            checked={row.getIsSelected()}
            onCheckedChange={(v) => row.toggleSelected(!!v)}
          />
        ),
      },
      {
        id: "name",
        header: () => sortHeader("Product", "name"),
        cell: ({ row: { original: p } }) => (
          <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
            <Image
              src={p.image ?? "/images/products/placeholder.svg"}
              alt=""
              width={44}
              height={44}
              className="size-11 shrink-0 rounded-lg bg-muted object-cover"
            />
            <span className="min-w-0">
              <span className="block truncate font-medium hover:text-gold-text">{p.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {readOnly && p.code ? `${p.code} · ` : ""}
                {p.brand}
                {p.category ? ` · ${p.category}` : ""}
              </span>
            </span>
          </Link>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row: { original: p } }) => (
          <div className="flex flex-wrap gap-1">
            <Badge variant={p.isActive ? "default" : "outline"}>{p.isActive ? "Live" : "Hidden"}</Badge>
            {p.featured && <Badge variant="secondary">Best seller</Badge>}
            {p.isNew && <Badge variant="secondary">New</Badge>}
          </div>
        ),
      },
      {
        id: "price",
        header: () => sortHeader("Price", "price", "right"),
        cell: ({ row: { original: p } }) => (
          <div className="text-right tabular-nums">
            {formatPrice(p.price)}
            {p.compareAtPrice && (
              <span className="block text-xs text-muted-foreground line-through">{formatPrice(p.compareAtPrice)}</span>
            )}
          </div>
        ),
      },
      {
        id: "stock",
        header: () => sortHeader("Stock", "stock", "right"),
        cell: ({ row: { original: p } }) => (
          <div className="text-right tabular-nums">
            <span className={cn(p.stock === 0 && "font-medium text-sale")}>{p.stock}</span>
            <span className="block text-xs text-muted-foreground">
              {p.variants} {p.variants === 1 ? "variant" : "variants"}
              {p.lowVariants > 0 && p.stock > 0 && <span className="text-sale"> · {p.lowVariants} low</span>}
            </span>
          </div>
        ),
      },
      {
        id: "updated",
        header: () => sortHeader("Updated", "updated"),
        cell: ({ row: { original: p } }) => (
          <span className="text-sm whitespace-nowrap text-muted-foreground">{formatDate(p.updatedAt)}</span>
        ),
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row: { original: p } }) =>
          readOnly ? (
            <Button asChild variant="ghost" size="icon" aria-label={`View ${p.name} on the store`}>
              <a href={`/product/${p.slug}`} target="_blank" rel="noreferrer">
                <Eye className="size-4" aria-hidden />
              </a>
            </Button>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={`Actions for ${p.name}`}>
                  <MoreHorizontal className="size-4" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href={`/admin/products/${p.id}`}>
                    <Pencil className="size-4" aria-hidden /> Edit
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a href={`/product/${p.slug}`} target="_blank" rel="noreferrer">
                    <Eye className="size-4" aria-hidden /> View on store
                  </a>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() =>
                    run(p.isActive ? "Product hidden." : "Product is live.", () =>
                      setProductsActive({ ids: [p.id], active: !p.isActive }),
                    )
                  }
                >
                  {p.isActive ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                  {p.isActive ? "Hide from store" : "Show on store"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => setConfirm({ ids: [p.id], label: `“${p.name}”` })}
                >
                  <Trash2 className="size-4" aria-hidden /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ),
      },
    ];
    return readOnly ? cols.filter((c) => c.id !== "select") : cols;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rebuilt when the sort changes
  }, [query.sort, query.dir, readOnly]);

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table manages its own memoisation
  const table = useReactTable({
    data: result.rows,
    columns,
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    pageCount: result.pages,
    state: { rowSelection: selection },
    onRowSelectionChange: setSelection,
  });

  const selectedIds = Object.keys(selection).filter((k) => selection[k]);
  const filtered = query.q || query.category || query.status !== "all";
  const from = result.total === 0 ? 0 : (query.page - 1) * query.size + 1;
  const to = Math.min(result.total, query.page * query.size);

  return (
    <div className="grid gap-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, brand or SKU"
            aria-label="Search products"
            className="h-10 rounded-full bg-card pl-9"
          />
        </div>
        <Select value={query.category || "all"} onValueChange={(v) => setParams({ category: v })}>
          <SelectTrigger className="h-10 w-44 rounded-full bg-card data-[size=default]:h-10" aria-label="Category">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.slug}>
                {c.name}
              </SelectItem>
            ))}
            <SelectItem value="none">No category</SelectItem>
          </SelectContent>
        </Select>
        <Select value={query.status} onValueChange={(v) => setParams({ status: v })}>
          <SelectTrigger className="h-10 w-40 rounded-full bg-card data-[size=default]:h-10" aria-label="Status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {navigating && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Loading" />}
      </div>

      {/* Bulk actions */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm text-ivory">
          <span className="mr-auto">{selectedIds.length} selected</span>
          <Button
            size="sm"
            variant="secondary"
            disabled={acting}
            onClick={() => run("Products are live.", () => setProductsActive({ ids: selectedIds, active: true }))}
          >
            <Eye className="size-4" aria-hidden /> Show
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={acting}
            onClick={() => run("Products hidden.", () => setProductsActive({ ids: selectedIds, active: false }))}
          >
            <EyeOff className="size-4" aria-hidden /> Hide
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={acting}
            onClick={() => setConfirm({ ids: selectedIds, label: `${selectedIds.length} products` })}
          >
            <Trash2 className="size-4" aria-hidden /> Delete
          </Button>
        </div>
      )}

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
                      h.column.id === "select" && "w-10 pl-5",
                      (h.column.id === "price" || h.column.id === "stock") && "text-right",
                      h.column.id === "updated" && "hidden lg:table-cell",
                      h.column.id === "status" && "hidden md:table-cell",
                      h.column.id === "actions" && "w-12 pr-5",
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
              <TableRow key={row.id} data-state={row.getIsSelected() ? "selected" : undefined}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className={cn(
                      cell.column.id === "select" && "pl-5",
                      cell.column.id === "name" && "max-w-80",
                      cell.column.id === "updated" && "hidden lg:table-cell",
                      cell.column.id === "status" && "hidden md:table-cell",
                      cell.column.id === "actions" && "pr-5",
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
            <Package className="size-8 text-gold-text" aria-hidden />
            <p className="font-medium">{filtered ? "No products match these filters" : "No products yet"}</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              {filtered
                ? "Try a different search or clear the filters."
                : readOnly
                  ? "Add products in E-Footwear and they appear here within a minute."
                  : "Add your first product, or import your whole catalogue from a CSV file."}
            </p>
            {filtered ? (
              <Button
                variant="outline"
                className="rounded-full"
                onClick={() => {
                  setSearch("");
                  setParams({ q: null, category: null, status: null });
                }}
              >
                Clear filters
              </Button>
            ) : readOnly ? null : (
              <div className="flex gap-2">
                <Button asChild variant="outline" className="rounded-full">
                  <Link href="/admin/products/import">
                    <Upload className="size-4" aria-hidden /> Import CSV
                  </Link>
                </Button>
                <Button asChild className="rounded-full">
                  <Link href="/admin/products/new">
                    <Plus className="size-4" aria-hidden /> Add product
                  </Link>
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <p>{result.total === 0 ? "0 products" : `${from}–${to} of ${result.total} products`}</p>
        <div className="flex items-center gap-2">
          <Select value={String(query.size)} onValueChange={(v) => setParams({ size: v })}>
            <SelectTrigger className="h-9 w-28 rounded-full data-[size=default]:h-9" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[20, 50, 100].map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n} / page
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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

      <Dialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {confirm?.label}?</DialogTitle>
            <DialogDescription>
              This removes the product, its photos, sizes and stock history from the store and from customers’ bags and
              wishlists. Past orders keep their details. This can’t be undone. To take a product off sale temporarily,
              hide it instead.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={acting}
              onClick={() => confirm && run("Deleted.", () => deleteProducts({ ids: confirm.ids }))}
            >
              {acting && <Loader2 className="size-4 animate-spin" aria-hidden />} Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
