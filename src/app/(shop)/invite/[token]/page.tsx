import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { AcceptInviteForm } from "@/components/auth/accept-invite-form";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/session";
import { findValidInvite } from "@/server/queries/staff";

export const metadata: Metadata = { title: "Join the team", robots: { index: false, follow: false } };

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <Suspense
      fallback={
        <AuthShell eyebrow="Team invite" title="Join Orvi">
          <Skeleton className="h-48 rounded-2xl" />
        </AuthShell>
      }
    >
      <InviteContent params={params} />
    </Suspense>
  );
}

async function InviteContent({ params }: Pick<PageProps<"/invite/[token]">, "params">) {
  const { token } = await params;
  const invite = await findValidInvite(token);

  if (!invite) {
    return (
      <AuthShell
        eyebrow="Team invite"
        title="Link Expired"
        subtitle="This invite has expired or was already used. Ask an admin to send you a new link."
      >
        <Link href="/" className="text-sm font-medium underline underline-offset-4">
          Back to the store
        </Link>
      </AuthShell>
    );
  }

  const current = invite.hasAccount ? await getCurrentUser() : null;
  const role = invite.role === "admin" ? "an admin" : "a staff member";

  return (
    <AuthShell
      eyebrow="Team invite"
      title="Join the Orvi Team"
      subtitle={`You’ve been invited as ${role} for ${invite.email}.`}
    >
      {invite.hasAccount && current?.email !== invite.email ? (
        <div className="grid gap-4 text-sm">
          <p>
            There’s already an account for <strong>{invite.email}</strong>. Sign in with it, then come back to this link
            to accept.
          </p>
          <Link
            href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`}
            className="inline-flex h-12 items-center justify-center rounded-full bg-navy px-8 text-xs font-semibold tracking-[0.2em] text-ivory uppercase"
          >
            Sign in as {invite.email}
          </Link>
        </div>
      ) : (
        <AcceptInviteForm token={token} email={invite.email} needsAccount={!invite.hasAccount} />
      )}
    </AuthShell>
  );
}
