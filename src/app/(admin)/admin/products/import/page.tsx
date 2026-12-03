import type { Metadata } from "next";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { ImportPanel } from "@/components/admin/products/import-panel";

export const metadata: Metadata = { title: "Import products" };

export default function ImportProductsPage() {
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
