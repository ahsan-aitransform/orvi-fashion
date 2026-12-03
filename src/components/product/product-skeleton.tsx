import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors the product page layout (breadcrumb, gallery, purchase panel) to avoid layout shift. */
export function ProductPageSkeleton() {
  return (
    <div className="container-page py-8 lg:py-12" aria-busy="true" aria-label="Loading product">
      <Skeleton className="mb-8 h-3 w-48 bg-card" />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)]">
        <div className="flex flex-col-reverse gap-4 md:flex-row">
          <div className="flex gap-3 md:flex-col">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="size-20 rounded-2xl bg-card md:size-24" />
            ))}
          </div>
          <Skeleton className="aspect-square flex-1 rounded-[2rem] bg-card" />
        </div>
        <div className="space-y-5 lg:py-4">
          <Skeleton className="h-6 w-40 rounded-full bg-card" />
          <Skeleton className="h-3 w-28 bg-card" />
          <Skeleton className="h-12 w-4/5 bg-card" />
          <Skeleton className="h-4 w-48 bg-card" />
          <Skeleton className="h-8 w-32 bg-card" />
          <Skeleton className="h-20 w-full bg-card" />
          <div className="flex gap-3 pt-4">
            <Skeleton className="size-10 rounded-full bg-card" />
            <Skeleton className="size-10 rounded-full bg-card" />
          </div>
          <div className="grid grid-cols-4 gap-2 pt-4 sm:grid-cols-6">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-12 rounded-xl bg-card" />
            ))}
          </div>
          <Skeleton className="mt-4 h-14 w-full rounded-full bg-card" />
          <Skeleton className="h-14 w-full rounded-full bg-card" />
        </div>
      </div>
    </div>
  );
}
