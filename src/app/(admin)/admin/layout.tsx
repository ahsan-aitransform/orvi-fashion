import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminTopbar } from "@/components/admin/admin-topbar";
import { DeniedToast } from "@/components/denied-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { requireStaffPage } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin | Orvi Fashion" },
  robots: { index: false, follow: false },
};

/**
 * Admin shell. proxy.ts already turned away guests and customers; this re-checks the session and
 * role against the database before anything renders. The check reads cookies, so it streams
 * behind a skeleton of the shell.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<AdminShellSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  const user = await requireStaffPage();
  return (
    <SidebarProvider>
      <AdminSidebar role={user.role} />
      <SidebarInset id="main" className="min-w-0 bg-background">
        <AdminTopbar user={{ name: user.name, email: user.email, role: user.role }} />
        <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </SidebarInset>
      <Suspense>
        <DeniedToast />
      </Suspense>
    </SidebarProvider>
  );
}

function AdminShellSkeleton() {
  return (
    <div className="flex min-h-svh" aria-busy="true" aria-label="Loading admin">
      <div className="hidden w-64 shrink-0 bg-navy md:block" />
      <div className="flex-1">
        <div className="h-16 border-b" />
        <div className="grid gap-4 p-8">
          <Skeleton className="h-8 w-56" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
