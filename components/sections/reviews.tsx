import { Quote, Star } from "lucide-react";
import { Reveal } from "@/components/effects/reveal";
import { SectionHeading } from "./section-heading";

// SAMPLE DATA: placeholder testimonials for layout only. Replace with real, verified customer reviews.
const sampleReviews = [
  {
    name: "Sample Customer A",
    location: "Multan",
    rating: 5,
    text: "Placeholder review: the loafers fit true to size and felt comfortable from the very first wear.",
  },
  {
    name: "Sample Customer B",
    location: "Lahore",
    rating: 5,
    text: "Placeholder review: beautiful packaging, quick delivery and the heels look even better in person.",
  },
  {
    name: "Sample Customer C",
    location: "Multan",
    rating: 4,
    text: "Placeholder review: found school shoes for both kids in one visit. Helpful staff, easy exchange.",
  },
];

export function Reviews() {
  return (
    <section aria-labelledby="reviews-title" className="bg-card/60 py-20 lg:py-28">
      <div className="container-page">
        <SectionHeading
          id="reviews-title"
          eyebrow="Kind words"
          title="From Our Customers"
          subtitle="Sample reviews · placeholder content"
          align="center"
        />
        <ul className="mt-14 grid gap-6 md:grid-cols-3">
          {sampleReviews.map((r, i) => (
            <li key={r.name}>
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
                  <blockquote className="mt-4 flex-1 font-serif text-xl leading-snug italic">“{r.text}”</blockquote>
                  <figcaption className="mt-6 text-sm">
                    <span className="font-semibold">{r.name}</span>
                    <span className="text-muted-foreground"> · {r.location}</span>
                  </figcaption>
                  <span className="absolute top-6 right-6 rounded-full border border-dashed px-2.5 py-1 text-[0.6rem] font-semibold tracking-[0.15em] text-muted-foreground uppercase">
                    Sample
                  </span>
                </figure>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
