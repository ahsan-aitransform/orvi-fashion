import { getShowcase } from "@/server/queries/catalog";
import { ProductShowcase } from "./product-showcase";

export async function ProductShowcaseSection() {
  return <ProductShowcase {...await getShowcase()} />;
}
