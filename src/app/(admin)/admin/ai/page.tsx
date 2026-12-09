import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { AskAi } from "@/components/admin/ai/ask-ai";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminPage } from "@/lib/auth/session";
import { aiConfigured, aiModel } from "@/server/ai/agent";

export const metadata: Metadata = { title: "Ask AI" };

export default function AskAiPage() {
  return (
    <>
      <AdminPageHeading
        title="Ask AI"
        description="Ask about sales, products, stock, customers, coupons and reviews. It reads your data (never changes it) and shows how it got each answer."
      />
      <Suspense fallback={<Skeleton className="h-[32rem] max-w-4xl rounded-2xl" />}>
        <AskAiContent />
      </Suspense>
    </>
  );
}

async function AskAiContent() {
  await requireAdminPage("/admin/ai");
  return <AskAi configured={aiConfigured()} model={aiModel()} />;
}
