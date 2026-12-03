"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Link2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { renewInvite, revokeInvite } from "@/server/actions/staff";
import { formatDate } from "@/lib/format";
import { CopyLink } from "./copy-link";

type Invite = { id: string; email: string; role: "customer" | "staff" | "admin"; expiresAt: Date };

export function PendingInvites({ invites }: { invites: Invite[] }) {
  const [pending, start] = useTransition();
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);

  if (!invites.length) return <p className="text-sm text-muted-foreground">No pending invites.</p>;

  return (
    <>
      <ul className="divide-y overflow-hidden rounded-2xl bg-card shadow-soft ring-1 ring-border">
        {invites.map((inv) => (
          <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div>
              <p className="text-sm font-medium">{inv.email}</p>
              <p className="text-xs text-muted-foreground">
                <span className="capitalize">{inv.role}</span> · expires {formatDate(inv.expiresAt)}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await renewInvite({ id: inv.id });
                    if (res.ok) setLink({ email: res.data.email, url: res.data.link });
                    else toast.error(res.error);
                  })
                }
              >
                <Link2 /> New link
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={pending}
                className="text-sale hover:bg-sale-soft hover:text-sale"
                onClick={() =>
                  start(async () => {
                    const res = await revokeInvite({ id: inv.id });
                    if (res.ok) toast.success("Invite revoked");
                    else toast.error(res.error);
                  })
                }
              >
                <Trash2 /> Revoke
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <Dialog open={!!link} onOpenChange={(o) => !o && setLink(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New invite link</DialogTitle>
            <DialogDescription>
              For {link?.email}. The previous link no longer works. This one expires in 7 days.
            </DialogDescription>
          </DialogHeader>
          {link && <CopyLink url={link.url} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
