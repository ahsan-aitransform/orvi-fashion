import Image from "next/image";
import Link from "next/link";
import { Parallax } from "@/components/effects/parallax";
import { Reveal } from "@/components/effects/reveal";
import { getProduct } from "@/data/products";

/** Featured collection banner. Layered parallax: arches, back shoe and front shoe drift at different speeds. */
export function FeaturedCollection() {
  const back = getProduct("sahara-chelsea-boot")!;
  const front = getProduct("zara-satin-stiletto")!;
  return (
    <section aria-labelledby="featured-title" className="container-page py-20 lg:py-28">
      <div className="relative isolate grid overflow-hidden rounded-[2.5rem] bg-navy text-ivory lg:grid-cols-2">
        <Parallax offset={40} className="pointer-events-none absolute inset-0 -z-10">
          <span aria-hidden className="arch absolute top-16 right-[8%] h-[120%] w-[38%] border border-gold/25" />
          <span aria-hidden className="arch absolute top-28 right-[14%] h-[120%] w-[26%] border border-gold/15" />
        </Parallax>

        <Reveal className="relative z-10 p-8 sm:p-14 lg:p-20">
          <p className="eyebrow text-gold">Featured collection</p>
          <h2 id="featured-title" className="display-lg mt-4">
            The Winter Atelier
          </h2>
          <p className="subhead mt-4 text-ivory/90">Velvet evenings, suede mornings.</p>
          <p className="mt-6 max-w-md leading-relaxed text-ivory/75">
            Hand-finished boots, satin heels and polished loafers in deep, warm tones, designed for wedding season, cool
            evenings and every celebration in between.
          </p>
          <Link
            href="/shop?filter=new"
            className="mt-10 inline-flex h-13 items-center rounded-full bg-gold px-9 text-sm font-semibold tracking-[0.2em] text-navy uppercase shadow-gold transition-transform hover:-translate-y-0.5"
          >
            Discover the collection
          </Link>
        </Reveal>

        <div className="relative h-80 sm:h-[26rem] lg:h-auto lg:min-h-[34rem]">
          <Parallax offset={70} className="absolute top-6 right-[30%] w-[52%] sm:w-[42%] lg:top-16">
            <div className="arch overflow-hidden shadow-lift">
              <Image
                src={back.images[0]}
                alt={back.name}
                width={480}
                height={480}
                className="aspect-[4/5] object-cover"
              />
            </div>
          </Parallax>
          <Parallax offset={-50} className="absolute right-[6%] bottom-6 w-[48%] sm:w-[38%] lg:bottom-16">
            <div className="arch overflow-hidden shadow-lift ring-4 ring-navy">
              <Image
                src={front.images[0]}
                alt={front.name}
                width={420}
                height={420}
                className="aspect-[4/5] object-cover"
              />
            </div>
          </Parallax>
        </div>
      </div>
    </section>
  );
}
