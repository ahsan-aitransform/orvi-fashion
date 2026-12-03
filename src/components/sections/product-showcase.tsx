"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { ProductCard } from "@/components/product/product-card";
import { Reveal } from "@/components/effects/reveal";
import type { Product } from "@/types/product";

function ProductCarousel({ items }: { items: Product[] }) {
  return (
    <Carousel opts={{ align: "start", loop: false }} className="mt-10">
      {/* py padding gives the tilted cards room for their lift and shadow */}
      <CarouselContent className="-ml-5 py-4">
        {items.map((p, i) => (
          <CarouselItem key={p.id} className="basis-[78%] pl-5 sm:basis-1/2 lg:basis-1/3 xl:basis-1/4">
            <ProductCard product={p} index={i} />
          </CarouselItem>
        ))}
      </CarouselContent>
      <div className="mt-6 flex justify-end gap-3">
        <CarouselPrevious className="static size-11 translate-y-0 rounded-full" />
        <CarouselNext className="static size-11 translate-y-0 rounded-full" />
      </div>
    </Carousel>
  );
}

/** New Arrivals / Best Sellers carousel (data from the server wrapper in product-showcase-section). */
export function ProductShowcase({ newArrivals, bestSellers }: { newArrivals: Product[]; bestSellers: Product[] }) {
  const tabs = [
    { value: "new", label: "New Arrivals", items: newArrivals },
    { value: "best", label: "Best Sellers", items: bestSellers },
  ].filter((t) => t.items.length > 0);
  if (!tabs.length) return null;
  return (
    <section aria-labelledby="showcase-title" className="bg-card/60 py-20 lg:py-28">
      <div className="container-page">
        <Tabs defaultValue={tabs[0].value}>
          <Reveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="eyebrow text-gold-text">The edit</p>
              <h2 id="showcase-title" className="display-lg mt-4">
                Loved This Season
              </h2>
            </div>
            <TabsList className="h-12 rounded-full bg-background p-1 shadow-soft">
              {tabs.map((t) => (
                <TabsTrigger
                  key={t.value}
                  value={t.value}
                  className="h-10 rounded-full px-5 text-xs font-semibold tracking-[0.16em] uppercase data-[state=active]:bg-navy data-[state=active]:text-ivory dark:data-[state=active]:bg-gold dark:data-[state=active]:text-navy"
                >
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Reveal>
          {tabs.map((t) => (
            <TabsContent key={t.value} value={t.value}>
              <ProductCarousel items={t.items} />
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </section>
  );
}
