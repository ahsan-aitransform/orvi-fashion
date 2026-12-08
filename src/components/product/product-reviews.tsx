import { BadgeCheck, Star } from "lucide-react";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getProductReviews } from "@/server/queries/reviews";
import type { Product } from "@/types/product";
import { ReviewForm } from "./review-form";

export function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn("flex", className)} role="img" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={cn("size-4", i < Math.round(rating) ? "fill-gold text-gold" : "text-border")}
          aria-hidden
        />
      ))}
    </span>
  );
}

export async function ProductReviews({ product }: { product: Product }) {
  const list = await getProductReviews(product.id);
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, count: list.filter((r) => r.rating === n).length }));

  return (
    <section id="reviews" aria-labelledby="reviews-heading" className="mt-16 max-w-3xl scroll-mt-24 lg:mt-20">
      <h2 id="reviews-heading" className="font-display text-2xl">
        Reviews
      </h2>
      {list.length > 0 ? (
        <div className="mt-6 flex flex-wrap items-center gap-8">
          <div>
            <p className="font-display text-5xl tabular-nums">{product.rating.toFixed(1)}</p>
            <Stars rating={product.rating} className="mt-2" />
            <p className="mt-1 text-sm text-muted-foreground">
              {product.reviewCount} {product.reviewCount === 1 ? "review" : "reviews"}
            </p>
          </div>
          <ul className="grid min-w-56 flex-1 gap-1.5 text-sm" aria-label="Ratings breakdown">
            {dist.map((d) => (
              <li key={d.n} className="flex items-center gap-3">
                <span className="w-10 text-muted-foreground tabular-nums">{d.n} star</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-gold"
                    style={{ width: `${list.length ? (d.count / list.length) * 100 : 0}%` }}
                  />
                </span>
                <span className="w-6 text-right text-muted-foreground tabular-nums">{d.count}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-3 text-muted-foreground">No reviews yet. Bought this pair? Tell others what you think.</p>
      )}

      <div className="mt-6">
        <ReviewForm productId={product.id} productName={product.name} />
      </div>

      {list.length > 0 && (
        <ul className="mt-8 divide-y border-t">
          {list.map((r) => (
            <li key={r.id} className="py-6">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Stars rating={r.rating} />
                {r.title && <p className="font-medium">{r.title}</p>}
              </div>
              <p className="mt-2 leading-relaxed whitespace-pre-line text-muted-foreground">{r.comment}</p>
              <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{r.authorName}</span>
                {r.verified && (
                  <span className="inline-flex items-center gap-1 text-gold-text">
                    <BadgeCheck className="size-3.5" aria-hidden /> Verified buyer
                  </span>
                )}
                <span>· {formatDate(r.createdAt)}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
