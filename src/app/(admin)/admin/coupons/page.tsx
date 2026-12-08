import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { CouponsManager } from "@/components/admin/coupons/coupons-manager";
import { Skeleton } from "@/components/ui/skeleton";
import { listAdminCoupons } from "@/server/queries/admin-coupons";

export const metadata: Metadata = { title: "Coupons" };

export default function CouponsPage() {
  return (
    <>
      <AdminPageHeading
        title="Coupons"
        description="Discount codes for checkout: percent or fixed, with optional minimum order, dates and usage limit."
      />
      <Suspense fallback={<Skeleton className="h-80 rounded-2xl" />}>
        <CouponsContent />
      </Suspense>
    </>
  );
}

async function CouponsContent() {
  return <CouponsManager coupons={await listAdminCoupons()} />;
}
