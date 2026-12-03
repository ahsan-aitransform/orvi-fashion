import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { AddressBook } from "@/components/account/address-book";
import { requireUser } from "@/lib/auth/session";
import { listAddresses } from "@/server/queries/addresses";

export const metadata: Metadata = { title: "Saved addresses", robots: { index: false } };

export default function AddressesPage() {
  return (
    <>
      <PageHeader eyebrow="My account" title="Saved Addresses" />
      <div className="container-page py-12 lg:py-16">
        <Link
          href="/account"
          prefetch={false}
          className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden /> Account
        </Link>
        <Suspense fallback={<Skeleton className="h-56 max-w-4xl rounded-[1.75rem]" />}>
          <Addresses />
        </Suspense>
      </div>
    </>
  );
}

async function Addresses() {
  const user = await requireUser("/account/addresses");
  return <AddressBook addresses={await listAddresses(user.id)} />;
}
