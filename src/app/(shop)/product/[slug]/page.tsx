import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ProductDetail } from "@/components/product/product-detail";
import { ProductCard } from "@/components/product/product-card";
import { SectionHeading } from "@/components/sections/section-heading";
import { ProductPageSkeleton } from "@/components/product/product-skeleton";
import { ProductReviews } from "@/components/product/product-reviews";
import { getProductBySlug, getProductSlugs, getPublicSettings, getRelatedProducts } from "@/server/queries/catalog";
import { formatPrice } from "@/lib/format";
import { site } from "@/lib/site";

// Prerender every live product at build time; new products render on first visit.
export async function generateStaticParams() {
  const slugs = (await getProductSlugs()).map((p) => ({ slug: p.slug }));
  // Cache Components needs at least one param to validate the route at build time; with an
  // empty catalogue this placeholder simply renders "not found".
  return slugs.length ? slugs : [{ slug: "__none" }];
}

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  return {
    title: product.name,
    description: product.description,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      title: `${product.name} | Orvi Fashion`,
      description: product.description,
      images: [{ url: product.images[0], alt: product.name }],
    },
  };
}

// The page itself never awaits `params`: it renders a shared App Shell (the skeleton), and the
// slug-specific content streams in under Suspense. Every product link then reuses one prefetched
// shell, so navigations between products are instant. generateStaticParams still prerenders the
// full HTML for direct visits.
export default function ProductPage({ params }: PageProps<"/product/[slug]">) {
  return (
    <Suspense fallback={<ProductPageSkeleton />}>
      <ProductContent params={params} />
    </Suspense>
  );
}

async function ProductContent({ params }: { params: PageProps<"/product/[slug]">["params"] }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [related, settings] = await Promise.all([
    getRelatedProducts(product.id, product.category, product.gender),
    getPublicSettings(),
  ]);
  const inStock = product.variants.some((v) => v.stock > 0);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    sku: product.variants[0]?.id ?? product.id,
    brand: { "@type": "Brand", name: product.brand },
    category: product.categoryName,
    image: product.images.map((i) => `${site.url}${i}`),
    color: product.colors.map((c) => c.name).join(", "),
    ...(product.reviewCount > 0 && {
      aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating, reviewCount: product.reviewCount },
    }),
    offers: {
      "@type": "Offer",
      url: `${site.url}/product/${product.slug}`,
      priceCurrency: "PKR",
      price: (product.price / 100).toFixed(0),
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: site.name },
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <div className="container-page py-8 lg:py-12">
        <nav aria-label="Breadcrumb" className="mb-8 text-xs text-muted-foreground">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li className="flex items-center gap-1.5">
              <Link href="/" className="hover:text-foreground">
                Home
              </Link>
              <ChevronRight className="size-3" aria-hidden />
            </li>
            <li className="flex items-center gap-1.5">
              <Link href={`/shop?category=${product.category}`} className="hover:text-foreground">
                {product.categoryName}
              </Link>
              <ChevronRight className="size-3" aria-hidden />
            </li>
            <li aria-current="page" className="text-foreground">
              {product.name}
            </li>
          </ol>
        </nav>

        <ProductDetail product={product} />

        <div className="mt-16 max-w-3xl lg:mt-20">
          <Accordion type="single" collapsible defaultValue="details">
            <AccordionItem value="details">
              <AccordionTrigger className="font-display text-lg hover:no-underline">
                Details &amp; materials
              </AccordionTrigger>
              <AccordionContent>
                <ul className="list-inside list-disc space-y-1.5 text-muted-foreground marker:text-gold">
                  {product.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="shipping">
              <AccordionTrigger className="font-display text-lg hover:no-underline">Shipping</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Delivery across Pakistan in 2–5 working days. Free on orders over{" "}
                {formatPrice(settings.freeDeliveryThreshold)}; otherwise {formatPrice(settings.deliveryFee)}. Same-day
                pick-up available from our {site.address.city} store.
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="returns">
              <AccordionTrigger className="font-display text-lg hover:no-underline">
                Returns &amp; exchanges
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground">
                Unworn pairs in original packaging can be exchanged or returned within 14 days, in store or by courier.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>

        <ProductReviews product={product} />
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="bg-card/60 py-20">
          <div className="container-page">
            <SectionHeading id="related-title" eyebrow="You may also like" title="Complete the Look" />
            <ul className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
              {related.map((p, i) => (
                <li key={p.id}>
                  <ProductCard product={p} index={i} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
