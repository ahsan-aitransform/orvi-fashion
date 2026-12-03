import { Hero } from "@/components/sections/hero";
import { Categories } from "@/components/sections/categories";
import { PromoBanners } from "@/components/sections/promo-banners";
import { ProductShowcaseSection } from "@/components/sections/product-showcase-section";
import { FeaturedCollection } from "@/components/sections/featured-collection";
import { WhyOrvi } from "@/components/sections/why-orvi";
import { Reviews } from "@/components/sections/reviews";
import { Gallery } from "@/components/sections/gallery";
import { Newsletter } from "@/components/sections/newsletter";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Categories />
      <PromoBanners />
      <ProductShowcaseSection />
      <FeaturedCollection />
      <WhyOrvi />
      <Reviews />
      <Gallery />
      <Newsletter />
    </>
  );
}
