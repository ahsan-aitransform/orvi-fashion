import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, Upload } from "lucide-react";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { ProductsTable } from "@/components/admin/products/products-table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { listAdminProducts, listCategoryOptions, parseAdminProductQuery } from "@/server/queries/admin-products";

export const metadata: Metadata = { title: "Products" };

export default function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <>
      <AdminPageHeading
        title="Products"
        description="Add, edit, hide or delete products. Changes show on the store straight away."
        actions={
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
        }
      />
      <Suspense fallback={<Skeleton className="h-[28rem] rounded-2xl" />}>
        <ProductsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ProductsContent({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  const query = parseAdminProductQuery(await searchParams);
  const [result, categories] = await Promise.all([listAdminProducts(query), listCategoryOptions()]);
  return <ProductsTable query={query} result={result} categories={categories} />;
}
