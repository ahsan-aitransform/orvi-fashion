import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { CustomersTable } from "@/components/admin/customers/customers-table";
import { Skeleton } from "@/components/ui/skeleton";
import { listAdminCustomers, parseAdminCustomerQuery } from "@/server/queries/admin-customers";

export const metadata: Metadata = { title: "Customers" };

export default function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  return (
    <>
      <AdminPageHeading
        title="Customers"
        description="Everyone who has ordered, grouped by phone number: order history, COD risk, tags and notes."
      />
      <Suspense fallback={<Skeleton className="h-[28rem] rounded-2xl" />}>
        <CustomersContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function CustomersContent({ searchParams }: Pick<PageProps<"/admin/customers">, "searchParams">) {
  const query = parseAdminCustomerQuery(await searchParams);
  return <CustomersTable query={query} result={await listAdminCustomers(query)} />;
}
