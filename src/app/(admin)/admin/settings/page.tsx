import type { Metadata } from "next";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { SettingsForm } from "@/components/admin/settings/settings-form";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/db";
import { storeSettings } from "@/db/schema";
import { requireAdminPage } from "@/lib/auth/session";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <AdminPageHeading
        title="Settings"
        description="Delivery charges and the contact details shown on the website. Admins only."
      />
      <Suspense fallback={<Skeleton className="h-[32rem] max-w-3xl rounded-2xl" />}>
        <SettingsContent />
      </Suspense>
    </>
  );
}

async function SettingsContent() {
  await requireAdminPage("/admin/settings");
  const [s] = await db.select().from(storeSettings).where(eq(storeSettings.id, 1));
  return (
    <SettingsForm
      initial={{
        deliveryFee: (s?.deliveryFee ?? 25000) / 100,
        freeDeliveryThreshold: (s?.freeDeliveryThreshold ?? 500000) / 100,
        storeAddress: s?.storeAddress ?? `${site.address.street}, ${site.address.city}, Punjab`,
        phone: s?.phone ?? "",
        whatsapp: s?.whatsapp ?? "",
        email: s?.email ?? "",
        hours: s?.hours ?? "",
      }}
    />
  );
}
