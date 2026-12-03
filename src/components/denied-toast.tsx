"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

const MESSAGES: Record<string, string> = {
  admin: "That area is for the Orvi team only.",
  "admin-only": "Only admins can open that page.",
};

/** Explains a redirect from proxy.ts / the admin guards (`?denied=…`), then tidies the URL. */
export function DeniedToast() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const denied = params.get("denied");

  useEffect(() => {
    if (!denied || !MESSAGES[denied]) return;
    toast.error(MESSAGES[denied]);
    const next = new URLSearchParams(params);
    next.delete("denied");
    router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
  }, [denied, params, pathname, router]);

  return null;
}
