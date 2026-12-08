import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { ReviewsList } from "@/components/admin/reviews/reviews-list";
import { Skeleton } from "@/components/ui/skeleton";
import { listAdminReviews, parseAdminReviewQuery } from "@/server/queries/reviews";

export const metadata: Metadata = { title: "Reviews" };

export default function ReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  return (
    <>
      <AdminPageHeading
        title="Reviews"
        description="Customer reviews appear on the website only after you publish them. Product ratings come from published reviews."
      />
      <Suspense fallback={<Skeleton className="h-[28rem] rounded-2xl" />}>
        <ReviewsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ReviewsContent({ searchParams }: Pick<PageProps<"/admin/reviews">, "searchParams">) {
  const query = parseAdminReviewQuery(await searchParams);
  return <ReviewsList query={query} result={await listAdminReviews(query)} />;
}
