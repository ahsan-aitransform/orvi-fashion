import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Reveal } from "@/components/effects/reveal";
import { Parallax } from "@/components/effects/parallax";
import { WhyOrvi } from "@/components/sections/why-orvi";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Our Story",
  description: "Orvi Fashion is a footwear boutique on Nishter Road, Multan, with shoes for men, women and kids.",
  alternates: { canonical: "/about" },
};

// PLACEHOLDER COPY: replace with the owners' own story.
export default function AboutPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-navy text-ivory">
        <div className="container-page grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
          <Reveal>
            <p className="eyebrow text-gold">Our story</p>
            <h1 className="display-xl mt-5">
              Made for <span className="text-gold">Every Step</span>
            </h1>
            <p className="subhead mt-6 text-ivory/85">A neighbourhood boutique with a quiet love for good shoes.</p>
          </Reveal>
          <Parallax offset={30} className="mx-auto w-full max-w-sm">
            <div className="relative">
              <span aria-hidden className="arch absolute -inset-4 border border-gold/70" />
              <div className="arch relative aspect-[488/640] overflow-hidden">
                <Image
                  src="/images/store-front.jpg"
                  alt="Inside the Orvi Fashion store"
                  fill
                  sizes="384px"
                  className="object-cover object-bottom"
                />
              </div>
            </div>
          </Parallax>
        </div>
      </section>

      <section className="container-page grid gap-12 py-20 lg:grid-cols-[1fr_1.3fr] lg:gap-20 lg:py-28">
        <Reveal className="flex items-start justify-center">
          <Logo variant="navy" className="h-40 w-auto dark:hidden" />
          <Logo variant="white" className="hidden h-40 w-auto dark:block" />
        </Reveal>
        <Reveal delay={0.1} className="space-y-6 text-lg leading-relaxed text-muted-foreground">
          <p className="subhead text-foreground">
            Orvi began with a simple idea: everyone in the family deserves shoes that look beautiful and feel even
            better.
          </p>
          <p>
            From festive heels and wedding-season loafers to school shoes and weekend sneakers, every pair on our
            shelves is chosen for comfort, quality materials and quiet elegance.
          </p>
          <p>
            Our new store on {site.address.street}, {site.address.city} is a calm space to try on, take your time, and
            find the pair that fits your story. Visit us, or shop the collection online with delivery across Pakistan.
          </p>
          <Link href="/contact" className="eyebrow inline-block pt-2 text-gold-text underline-offset-8 hover:underline">
            Plan your visit →
          </Link>
        </Reveal>
      </section>

      <div className="bg-card/60">
        <WhyOrvi />
      </div>
    </>
  );
}
