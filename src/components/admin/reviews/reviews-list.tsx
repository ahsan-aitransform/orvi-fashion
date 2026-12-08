"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import {
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Loader2,
  MessageSquareText,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { deleteReviews, setReviewApproved } from "@/server/actions/reviews";
import type { AdminReviewQuery, AdminReviewRow, ReviewFilter } from "@/server/queries/reviews";

type Props = {
  query: AdminReviewQuery;
  result: { rows: AdminReviewRow[]; total: number; pages: number; tabs: Record<ReviewFilter, number> };
};

const TABS: { id: ReviewFilter; label: string }[] = [
  { id: "pending", label: "Waiting for approval" },
  { id: "approved", label: "Published" },
  { id: "all", label: "All" },
];

export function ReviewsList({ query, result }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [navigating, startNav] = useTransition();
  const [pending, start] = useTransition();

  function setParams(next: Record<string, string | number | null>) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === "" || (k === "filter" && v === "pending") || (k === "page" && v === 1)) sp.delete(k);
      else sp.set(k, String(v));
    }
    if (!("page" in next)) sp.delete("page");
    startNav(() => router.push(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false }));
  }

  function run(label: string, fn: () => Promise<{ ok: boolean; error?: string }>) {
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(label);
      else toast.error(r.error ?? "Something went wrong.");
    });
  }

  return (
    <div className="grid gap-4">
      <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Review status">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={query.filter === t.id}
            onClick={() => setParams({ filter: t.id })}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition-colors",
              query.filter === t.id
                ? "bg-navy text-ivory"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {t.label}
            <span
              className={cn(
                "rounded-full px-1.5 text-xs tabular-nums",
                query.filter === t.id ? "bg-ivory/15" : "bg-muted",
              )}
            >
              {result.tabs[t.id]}
            </span>
          </button>
        ))}
        {(navigating || pending) && (
          <Loader2 className="ml-2 size-4 animate-spin self-center text-muted-foreground" aria-label="Loading" />
        )}
      </div>

      {result.rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-16 text-center shadow-soft ring-1 ring-border">
          <MessageSquareText className="size-8 text-gold-text" aria-hidden />
          <p className="font-medium">
            {query.filter === "pending" ? "Nothing waiting for approval" : "No reviews here"}
          </p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Customers write reviews on product pages. New ones wait here until you publish them.
          </p>
        </div>
      ) : (
        <ul className={cn("grid gap-3 transition-opacity", navigating && "opacity-60")}>
          {result.rows.map((r) => (
            <li key={r.id} className="rounded-2xl bg-card p-5 shadow-soft ring-1 ring-border">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="flex" role="img" aria-label={`${r.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star
                      key={i}
                      className={cn("size-4", i < r.rating ? "fill-gold text-gold" : "text-border")}
                      aria-hidden
                    />
                  ))}
                </span>
                {r.title && <span className="font-medium">{r.title}</span>}
                <span
                  className={cn(
                    "ml-auto rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase",
                    r.approved
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-gold/20 text-gold-text",
                  )}
                >
                  {r.approved ? "Published" : "Waiting"}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed whitespace-pre-line">{r.comment}</p>
              <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{r.authorName}</span>
                {r.verified && (
                  <span className="inline-flex items-center gap-1 text-gold-text">
                    <BadgeCheck className="size-3.5" aria-hidden /> Verified buyer
                  </span>
                )}
                <span>· {formatDateTime(r.createdAt)} ·</span>
                {r.slug ? (
                  <Link href={`/product/${r.slug}#reviews`} target="_blank" className="hover:text-foreground">
                    {r.product}
                  </Link>
                ) : (
                  <span>Product no longer in E-Footwear</span>
                )}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {r.approved ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-full"
                    disabled={pending}
                    onClick={() => run("Review hidden.", () => setReviewApproved({ ids: [r.id], approved: false }))}
                  >
                    <EyeOff className="size-4" aria-hidden /> Hide
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    className="rounded-full"
                    disabled={pending}
                    onClick={() => run("Review published.", () => setReviewApproved({ ids: [r.id], approved: true }))}
                  >
                    <Check className="size-4" aria-hidden /> Publish
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-full text-sale hover:text-sale"
                  disabled={pending}
                  onClick={() => {
                    if (confirm("Delete this review for good?"))
                      run("Review deleted.", () => deleteReviews({ ids: [r.id] }));
                  }}
                >
                  <Trash2 className="size-4" aria-hidden /> Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {result.pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
          <Button
            variant="outline"
            size="icon"
            className="rounded-full"
            disabled={query.page <= 1 || navigating}
            onClick={() => setParams({ page: query.page - 1 })}
            aria-label="Previous page"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Button>
          <span className="tabular-nums">
            {query.page} / {result.pages}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="rounded-full"
            disabled={query.page >= result.pages || navigating}
            onClick={() => setParams({ page: query.page + 1 })}
            aria-label="Next page"
          >
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      )}
    </div>
  );
}
