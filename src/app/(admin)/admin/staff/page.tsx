import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { InviteDialog } from "@/components/admin/staff/invite-dialog";
import { PendingInvites } from "@/components/admin/staff/pending-invites";
import { TeamTable } from "@/components/admin/staff/team-table";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminPage } from "@/lib/auth/session";
import { listPendingInvites, listTeam } from "@/server/queries/staff";

export const metadata: Metadata = { title: "Staff" };

export default function StaffPage() {
  return (
    <>
      <AdminPageHeading
        title="Staff"
        description="Staff manage orders, products and customers. Admins can also manage the team and settings."
        actions={<InviteDialog />}
      />
      <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
        <StaffContent />
      </Suspense>
    </>
  );
}

async function StaffContent() {
  const admin = await requireAdminPage("/admin/staff");
  const [team, invites] = await Promise.all([listTeam(), listPendingInvites()]);
  return (
    <div className="grid gap-10">
      <TeamTable members={team} currentUserId={admin.id} />
      <section aria-labelledby="invites-heading">
        <h2
          id="invites-heading"
          className="mb-4 text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase"
        >
          Pending invites
        </h2>
        <PendingInvites invites={invites} />
      </section>
    </div>
  );
}
