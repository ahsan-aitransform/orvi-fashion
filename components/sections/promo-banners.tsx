import Link from "next/link";
import { Reveal } from "@/components/effects/reveal";
import { site } from "@/lib/site";

/** The navy "New Arrivals" and red sale banners from the category mockup. */
export function PromoBanners() {
  const pct = site.saleDiscountPercent;
  return (
    <section aria-label="Promotions" className="container-page grid gap-6 pb-20 lg:grid-cols-2 lg:pb-28">
      <Reveal>
        <div className="relative flex min-h-56 flex-col justify-center gap-6 overflow-hidden rounded-[2rem] bg-navy p-8 text-ivory sm:flex-row sm:items-center sm:justify-between sm:p-12">
          <span
            aria-hidden
            className="absolute top-[-30%] right-[-8%] size-[26rem] rounded-full border border-gold/40"
          />
          <div className="relative">
            <p className="eyebrow text-gold">Just landed</p>
            <h2 className="display-md mt-3">New Arrivals</h2>
            <p className="subhead mt-2 text-ivory/85">The winter collection is here</p>
          </div>
          <Link
            href="/shop?filter=new"
            className="relative inline-flex h-12 w-fit items-center rounded-full bg-gold px-8 text-sm font-semibold tracking-[0.2em] text-navy uppercase shadow-gold transition-transform hover:-translate-y-0.5"
          >
            Explore
          </Link>
        </div>
      </Reveal>
      <Reveal delay={0.1}>
        <div className="relative flex min-h-56 flex-col justify-center gap-6 overflow-hidden rounded-[2rem] bg-ribbon p-8 text-ivory sm:flex-row sm:items-center sm:justify-between sm:p-12">
          <span aria-hidden className="absolute top-[-20%] right-[22%] h-[140%] w-0.5 rotate-[24deg] bg-gold" />
          <div className="relative">
            <p className="eyebrow text-gold-soft">Limited-time offer</p>
            <h2 className="display-md mt-3">{pct ? `Up to ${pct}% Off` : "The Sale Edit"}</h2>
            <p className="subhead mt-2 text-ivory/90">In store &amp; online · limited time</p>
          </div>
          <Link
            href="/shop?filter=sale"
            className="relative inline-flex h-12 w-fit items-center rounded-full bg-ivory px-8 text-sm font-semibold tracking-[0.2em] text-ribbon uppercase transition-transform hover:-translate-y-0.5"
          >
            Shop sale
          </Link>
        </div>
      </Reveal>
    </section>
  );
}
