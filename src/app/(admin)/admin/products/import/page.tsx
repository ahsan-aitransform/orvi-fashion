import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PRODUCTS_MANAGED_IN_POS } from "@/lib/catalog-source";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { ImportPanel } from "@/components/admin/products/import-panel";

export const metadata: Metadata = { title: "Import products" };

export default function ImportProductsPage() {
  // Products are added and edited in E-Footwear (the code below is kept for later).
  if (PRODUCTS_MANAGED_IN_POS) redirect("/admin/products");
  return (
    <>
      <AdminPageHeading
        title="Import products"
        description="Add or update many products at once from a CSV file (Excel or Google Sheets → Save as CSV)."
      />
      <ImportPanel />
    </>
  );
}
