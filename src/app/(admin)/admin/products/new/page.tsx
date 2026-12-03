import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { ProductForm } from "@/components/admin/products/product-form";
import { Skeleton } from "@/components/ui/skeleton";
import { listCategoryOptions } from "@/server/queries/admin-products";

export const metadata: Metadata = { title: "Add product" };

export default function NewProductPage() {
  return (
    <>
      <AdminPageHeading
        title="Add product"
        description="Fill in the details, add sizes and colours with stock, then save."
      />
      <Suspense fallback={<Skeleton className="h-[40rem] rounded-2xl" />}>
        <NewProduct />
      </Suspense>
    </>
  );
}

async function NewProduct() {
  return <ProductForm product={null} categories={await listCategoryOptions()} />;
}
