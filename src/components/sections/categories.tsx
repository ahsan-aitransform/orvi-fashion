import Link from "next/link";
import { getCategories } from "@/server/queries/catalog";
import { CategoryIcon } from "@/components/brand/icons";
import { TiltCard } from "@/components/effects/tilt-card";
import { Reveal } from "@/components/effects/reveal";
import { SectionHeading } from "./section-heading";

/** "Shop by Category" from "Category tiles & banners.png": sand clay tiles; hovered tile turns navy. */
export async function Categories() {
  const categories = await getCategories();
  return (
    <section aria-labelledby="categories-title" className="container-page py-20 lg:py-28">
      <SectionHeading
        id="categories-title"
        eyebrow="Collections"
        title="Shop by Category"
        action={{ label: "View all", href: "/shop" }}
      />
      <ul className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-6">
        {categories.map((c, i) => (
          <li key={c.slug}>
            <Reveal delay={i * 0.06} className="h-full">
              <TiltCard className="rounded-[2rem]" max={10} floatDelay={i * 0.5}>
                <Link
                  href={`/shop?category=${c.slug}`}
                  className="group clay flex aspect-[4/5] flex-col items-center justify-center gap-6 rounded-[2rem] bg-card text-card-foreground transition-colors duration-500 hover:bg-navy hover:text-ivory focus-visible:bg-navy focus-visible:text-ivory"
                >
                  <span className="grid size-24 place-items-center rounded-full bg-surface-raised text-navy shadow-[0_18px_30px_-14px_hsl(var(--shadow-color)/0.35)] transition-colors duration-500 group-hover:bg-navy-raised group-hover:text-ivory group-focus-visible:bg-navy-raised group-focus-visible:text-ivory sm:size-28 dark:text-ivory">
                    <CategoryIcon
                      category={c.slug}
                      className="size-14 transition-transform duration-500 group-hover:scale-110 sm:size-16"
                    />
                  </span>
                  <span className="text-sm font-semibold tracking-[0.22em] uppercase">{c.name}</span>
                </Link>
              </TiltCard>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
