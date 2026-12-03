import Image from "next/image";
import { InstagramIcon } from "@/components/brand/icons";
import { Reveal } from "@/components/effects/reveal";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

// PLACEHOLDER: swap these for real Instagram posts (or an Instagram feed integration).
const tiles = [
  { src: "/images/store-front.jpg", alt: "The Orvi Fashion store front", className: "col-span-2 row-span-2" },
  ...[
    ["zara-satin-stiletto", "Zara Satin Stiletto"],
    ["regent-penny-loafer", "Regent Penny Loafer"],
    ["sana-strappy-sandal", "Sana Strappy Sandal"],
    ["sahara-chelsea-boot", "Sahara Chelsea Boot"],
    ["tiny-star-velcro-sneaker", "Tiny Star Velcro Sneaker"],
    ["eid-embellished-sandal", "Eid Embellished Sandal"],
    ["aurelia-leather-sneaker", "Aurelia Leather Sneaker"],
    ["hunza-high-top", "Hunza High-Top"],
  ].map(([slug, alt], i) => ({ src: `/images/products/${slug}-${i % 2 === 0 ? 2 : 1}.svg`, alt, className: "" })),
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
