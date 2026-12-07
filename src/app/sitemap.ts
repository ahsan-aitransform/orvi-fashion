import type { MetadataRoute } from "next";
import { getProductSlugs } from "@/server/queries/catalog";
import { site } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/shop", "/about", "/contact", "/track"].map((path) => ({
    url: `${site.url}${path}`,
    changeFrequency: "weekly" as const,
    priority: path === "" ? 1 : 0.8,
  }));
  const productPages = (await getProductSlugs()).map(({ slug, updatedAt }) => ({
    url: `${site.url}/product/${slug}`,
    lastModified: updatedAt,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));
  return [...pages, ...productPages];
}
