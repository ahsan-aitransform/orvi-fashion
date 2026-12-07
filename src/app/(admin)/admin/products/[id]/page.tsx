import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { PRODUCTS_MANAGED_IN_POS } from "@/lib/catalog-source";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { ProductForm } from "@/components/admin/products/product-form";
import { ProductStockView } from "@/components/admin/products/product-stock";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdminProduct, getProductStock, listCategoryOptions } from "@/server/queries/admin-products";

export const metadata: Metadata = { title: "Product" };

export default function ProductPage({ params }: PageProps<"/admin/products/[id]">) {
  return (
    <>
      <Link
        href="/admin/products"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden /> Products
      </Link>
      <Suspense fallback={<Skeleton className="h-[40rem] rounded-2xl" />}>
        {/* Products are added and edited in E-Footwear: show the stock instead of the editor (kept for later). */}
        {PRODUCTS_MANAGED_IN_POS ? <StockPage params={params} /> : <EditProduct params={params} />}
      </Suspense>
    </>
  );
}

async function StockPage({ params }: Pick<PageProps<"/admin/products/[id]">, "params">) {
  const { id } = await params;
  const product = await getProductStock(id);
  if (!product) notFound();
  return (
    <>
      <AdminPageHeading title={product.name} description="Stock in every store, read from E-Footwear." />
      <ProductStockView product={product} />
    </>
  );
}

async function EditProduct({ params }: Pick<PageProps<"/admin/products/[id]">, "params">) {
  const { id } = await params;
  const [product, categories] = await Promise.all([getAdminProduct(id), listCategoryOptions()]);
  if (!product) notFound();
  return (
    <>
      <AdminPageHeading title={product.name} description={`/product/${product.slug}`} />
      <ProductForm product={product} categories={categories} />
    </>
  );
}
