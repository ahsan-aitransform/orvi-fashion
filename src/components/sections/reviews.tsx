import Link from "next/link";
import { Quote, Star } from "lucide-react";
import { Reveal } from "@/components/effects/reveal";
import { getHomeReviews } from "@/server/queries/reviews";
import { SectionHeading } from "./section-heading";

/** Recent approved 4–5 star reviews. Hidden until customers have written some (no made-up testimonials). */
export async function Reviews() {
  const reviews = await getHomeReviews();
  if (!reviews.length) return null;
  return (
    <section aria-labelledby="reviews-title" className="bg-card/60 py-20 lg:py-28">
      <div className="container-page">
        <SectionHeading
          id="reviews-title"
          eyebrow="Kind words"
          title="From Our Customers"
          subtitle="Real reviews from Orvi customers"
          align="center"
        />
        <ul className="mt-14 grid gap-6 md:grid-cols-3">
          {reviews.map((r, i) => (
            <li key={r.id}>
              <Reveal delay={i * 0.1} className="h-full">
                <figure className="relative flex h-full flex-col rounded-[2rem] bg-background p-8 shadow-soft">
                  <Quote className="size-8 text-gold" aria-hidden />
                  <div className="mt-5 flex gap-0.5" role="img" aria-label={`${r.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, s) => (
                      <Star
                        key={s}
                        className={s < r.rating ? "size-4 fill-gold text-gold" : "size-4 text-border"}
                        aria-hidden
                      />
                    ))}
                  </div>
                  <blockquote className="mt-4 line-clamp-6 flex-1 font-serif text-xl leading-snug italic">
                    “{r.comment}”
                  </blockquote>
                  <figcaption className="mt-6 text-sm">
                    <span className="font-semibold">{r.authorName}</span>
                    <span className="text-muted-foreground">
                      {" · "}
                      <Link href={`/product/${r.slug}#reviews`} className="hover:text-foreground">
                        {r.product}
                      </Link>
                    </span>
                  </figcaption>
                </figure>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
