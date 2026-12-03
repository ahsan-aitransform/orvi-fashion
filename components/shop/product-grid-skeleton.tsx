import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function ProductGridSkeleton({ view = "grid", count = 6 }: { view?: "grid" | "list"; count?: number }) {
  return (
    <ul
      aria-busy="true"
      aria-label="Loading products"
      className={cn(view === "grid" ? "grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3" : "flex flex-col gap-4")}
    >
      {Array.from({ length: count }, (_, i) =>
        view === "grid" ? (
          <li key={i} className="overflow-hidden rounded-3xl bg-card">
            <Skeleton className="aspect-[4/5] rounded-none bg-secondary" />
            <div className="space-y-2.5 p-5">
              <Skeleton className="h-2.5 w-16 bg-secondary" />
              <Skeleton className="h-4 w-3/4 bg-secondary" />
              <Skeleton className="h-4 w-1/3 bg-secondary" />
            </div>
          </li>
        ) : (
          <li key={i} className="flex gap-6 rounded-3xl bg-card p-4">
            <Skeleton className="size-32 rounded-2xl bg-secondary sm:size-52" />
            <div className="flex-1 space-y-3 py-3">
              <Skeleton className="h-2.5 w-20 bg-secondary" />
              <Skeleton className="h-5 w-1/2 bg-secondary" />
              <Skeleton className="h-4 w-1/4 bg-secondary" />
            </div>
          </li>
        ),
      )}
    </ul>
  );
}
