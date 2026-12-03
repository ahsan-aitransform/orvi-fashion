import Image from "next/image";
import { InstagramIcon } from "@/components/brand/icons";
import { Reveal } from "@/components/effects/reveal";
import { products } from "@/data/products";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

// PLACEHOLDER: swap these for real Instagram posts (or an Instagram feed integration).
const tiles = [
  { src: "/images/store-front.jpg", alt: "The Orvi Fashion store front", className: "col-span-2 row-span-2" },
  ...[products[2], products[6], products[8], products[4], products[10], products[12], products[0], products[13]].map(
    (p, i) => ({
      src: p.images[i % 2 === 0 ? 1 : 0],
      alt: p.name,
      className: "",
    }),
  ),
];

export function Gallery() {
  return (
    <section aria-labelledby="gallery-title" className="container-page py-20 lg:py-28">
      <Reveal className="text-center">
        <p className="eyebrow text-gold-text">{site.social.handle}</p>
        <h2 id="gallery-title" className="display-lg mt-4">
          Follow Our Story
        </h2>
      </Reveal>
      <ul className="mt-12 grid auto-rows-[1fr] grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        {tiles.map((t, i) => (
          <li key={t.src + i} className={cn("aspect-square", t.className)}>
            <a
              href={site.social.instagram}
              aria-label={`${t.alt} on Instagram`}
              className="group relative block size-full overflow-hidden rounded-3xl"
            >
              <Image
                src={t.src}
                alt=""
                fill
                sizes={i === 0 ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 25vw, 50vw"}
                className="object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <span className="absolute inset-0 grid place-items-center bg-navy/0 text-ivory opacity-0 transition-all duration-500 group-hover:bg-navy/45 group-hover:opacity-100">
                <InstagramIcon className="size-8" />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
