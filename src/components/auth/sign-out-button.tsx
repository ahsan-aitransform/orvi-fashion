"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { hardNavigate } from "@/lib/hard-navigate";
import { toast } from "sonner";
import { signOut } from "@/lib/auth/client";
import { cn } from "@/lib/utils";

export function SignOutButton({ className, children }: { className?: string; children?: React.ReactNode }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await signOut();
          toast.success("Signed out");
          hardNavigate("/");
        })
      }
      className={cn("inline-flex items-center gap-2 disabled:opacity-60", className)}
    >
      <LogOut className="size-4" aria-hidden />
      {children ?? "Sign out"}
    </button>
  );
}
