import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { ExportOrdersButton } from "@/components/admin/export-orders";
import { OrdersTable } from "@/components/admin/orders/orders-table";
import { Skeleton } from "@/components/ui/skeleton";
import { listAdminOrders, parseAdminOrderQuery } from "@/server/queries/admin-orders";

export const metadata: Metadata = { title: "Orders" };

export default function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  return (
    <>
      <AdminPageHeading
        title="Orders"
        description="Confirm new orders, add the courier and tracking number when you dispatch, and follow each order to delivery."
        actions={<ExportOrdersButton />}
      />
      <Suspense fallback={<Skeleton className="h-[28rem] rounded-2xl" />}>
        <OrdersContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function OrdersContent({ searchParams }: Pick<PageProps<"/admin/orders">, "searchParams">) {
  const query = parseAdminOrderQuery(await searchParams);
  return <OrdersTable query={query} result={await listAdminOrders(query)} />;
}
