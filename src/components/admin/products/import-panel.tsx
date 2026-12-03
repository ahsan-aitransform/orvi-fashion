"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatPrice } from "@/lib/format";
import { importProductsCsv, type ImportResult } from "@/server/actions/products";

const COLUMNS: [string, string][] = [
  ["handle", "Required. The product’s link, e.g. black-court-sneaker. Rows with the same handle are one product."],
  ["name", "Required for new products."],
  ["brand", "Defaults to Orvi."],
  ["category", "Category name or slug (sneakers, heels…). New names create a category."],
  ["gender", "women, men, kids or unisex."],
  ["price", "Required for new products. Whole rupees, e.g. 4999."],
  ["compare_at_price", "Optional “was” price for sales; must be higher than price."],
  ["description", "Product description."],
  ["details", "Bullet points separated by |"],
  ["images", "Image paths or links separated by | (first is the main photo)."],
  ["featured / new / active", "yes or no (defaults: no / no / yes)."],
  ["size, color", "Required on every row: one row per size + colour."],
  ["color_hex", "Optional swatch colour, e.g. #1C1C1C."],
  ["sku", "Optional; generated when empty."],
  ["stock", "Required. Units in stock for that size + colour."],
];

export function ImportPanel() {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<"check" | "import" | null>(null);

  function send(f: File, commit: boolean) {
    setMode(commit ? "import" : "check");
    start(async () => {
      const fd = new FormData();
      fd.set("file", f);
      fd.set("commit", String(commit));
      const r = await importProductsCsv(fd);
      setMode(null);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      setResult(r.data);
      if (r.data.committed) toast.success(`Imported ${r.data.products.length} products.`);
    });
  }

  const errors = result?.issues.filter((i) => !i.warning) ?? [];
  const warnings = result?.issues.filter((i) => i.warning) ?? [];
  const creates = result?.products.filter((p) => p.action === "create").length ?? 0;
  const updates = (result?.products.length ?? 0) - creates;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="grid content-start gap-6">
        <section className="rounded-2xl bg-card p-6 shadow-soft ring-1 ring-border">
          <h2 className="font-medium">1. Download the template</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Open it in Excel or Google Sheets, replace the example rows with your products, and save as CSV.
          </p>
          <Button asChild variant="outline" className="mt-4 rounded-full">
            <a href="/api/admin/products/template" download>
              <Download className="size-4" aria-hidden /> products-template.csv
            </a>
          </Button>
        </section>

        <section className="rounded-2xl bg-card p-6 shadow-soft ring-1 ring-border">
          <h2 className="font-medium">2. Upload and check</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Nothing is saved until you confirm. Existing products (same handle) are updated; their sizes are matched by
            size + colour and stock is set to the value in the file.
          </p>
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              setFile(f);
              setResult(null);
              send(f, false);
            }}
          />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button type="button" className="rounded-full" disabled={pending} onClick={() => input.current?.click()}>
              {mode === "check" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Upload className="size-4" aria-hidden />
              )}
              {file ? "Choose another file" : "Choose CSV file"}
            </Button>
            {file && (
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <FileSpreadsheet className="size-4" aria-hidden /> {file.name}
              </span>
            )}
          </div>
        </section>

        {result && (
          <section className="rounded-2xl bg-card p-6 shadow-soft ring-1 ring-border" aria-live="polite">
            <h2 className="font-medium">3. {result.committed ? "Done" : "Review and import"}</h2>

            {result.committed ? (
              <div className="mt-4 flex items-start gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
                <div>
                  Imported {creates} new and updated {updates} existing products.{" "}
                  <Link href="/admin/products" className="font-medium underline underline-offset-4">
                    View products
                  </Link>
                </div>
              </div>
            ) : errors.length > 0 ? (
              <div className="mt-4 rounded-xl bg-sale/10 p-4 text-sm">
                <p className="flex items-center gap-2 font-medium text-sale">
                  <AlertTriangle className="size-4" aria-hidden /> {errors.length} problem
                  {errors.length === 1 ? "" : "s"} to fix before importing
                </p>
                <ul className="mt-2 max-h-72 list-disc space-y-1 overflow-y-auto pl-5">
                  {errors.map((e, i) => (
                    <li key={i}>
                      {e.row > 0 && <strong>Row {e.row}: </strong>}
                      {e.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                Ready: {creates} new product{creates === 1 ? "" : "s"}, {updates} update{updates === 1 ? "" : "s"}
                {result.newCategories.length > 0 && `, new categories: ${result.newCategories.join(", ")}`}.
              </p>
            )}
            {warnings.map((w, i) => (
              <p key={i} className="mt-3 text-xs text-muted-foreground">
                Note: {w.message}
              </p>
            ))}

            {result.products.length > 0 && (
              <div className="mt-5 max-h-[28rem] overflow-auto rounded-xl ring-1 ring-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead className="text-right">Variants</TableHead>
                      <TableHead className="text-right">Stock</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.products.map((p) => (
                      <TableRow key={p.handle}>
                        <TableCell>
                          <span className="font-medium">{p.name}</span>{" "}
                          <Badge variant={p.action === "create" ? "default" : "secondary"} className="ml-1">
                            {p.action === "create" ? "New" : "Update"}
                          </Badge>
                          <span className="block text-xs text-muted-foreground">{p.handle}</span>
                        </TableCell>
                        <TableCell className="text-sm">{p.category ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatPrice(p.price)}</TableCell>
                        <TableCell className="text-right tabular-nums">{p.variants}</TableCell>
                        <TableCell className="text-right tabular-nums">{p.stock}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            {!result.committed && errors.length === 0 && result.products.length > 0 && file && (
              <Button className="mt-5 rounded-full" disabled={pending} onClick={() => send(file, true)}>
                {mode === "import" && <Loader2 className="size-4 animate-spin" aria-hidden />}
                Import {result.products.length} product{result.products.length === 1 ? "" : "s"}
              </Button>
            )}
          </section>
        )}
      </div>

      <aside className="rounded-2xl bg-card p-6 text-sm shadow-soft ring-1 ring-border lg:self-start">
        <h2 className="mb-3 text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">Columns</h2>
        <dl className="grid gap-3">
          {COLUMNS.map(([k, v]) => (
            <div key={k}>
              <dt className="font-mono text-xs font-semibold">{k}</dt>
              <dd className="text-muted-foreground">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-muted-foreground">
          Up to 5,000 rows and 2 MB per file. Lists use the | character.
        </p>
      </aside>
    </div>
  );
}
