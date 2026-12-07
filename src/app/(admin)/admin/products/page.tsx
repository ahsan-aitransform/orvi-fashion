import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Info, Plus, Upload } from "lucide-react";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { ProductsTable } from "@/components/admin/products/products-table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { POS_MANAGED_MESSAGE, PRODUCTS_MANAGED_IN_POS } from "@/lib/catalog-source";
import { listAdminProducts, listCategoryOptions, parseAdminProductQuery } from "@/server/queries/admin-products";

export const metadata: Metadata = { title: "Products" };

export default function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <>
      <AdminPageHeading
        title="Products"
        description={
          PRODUCTS_MANAGED_IN_POS
            ? "Everything on the store, with live Main Store stock and prices."
            : "Add, edit, hide or delete products. Changes show on the store straight away."
        }
        actions={
          PRODUCTS_MANAGED_IN_POS ? undefined : (
            <>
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
            </>
          )
        }
      />
      {PRODUCTS_MANAGED_IN_POS && (
        <p className="flex items-start gap-3 rounded-2xl border border-gold/40 bg-gold-soft/20 px-4 py-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-gold-text" aria-hidden />
          {POS_MANAGED_MESSAGE}
        </p>
      )}
      <Suspense fallback={<Skeleton className="h-[28rem] rounded-2xl" />}>
        <ProductsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ProductsContent({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  const query = parseAdminProductQuery(await searchParams);
  const [result, categories] = await Promise.all([listAdminProducts(query), listCategoryOptions()]);
  return <ProductsTable query={query} result={result} categories={categories} readOnly={PRODUCTS_MANAGED_IN_POS} />;
}
