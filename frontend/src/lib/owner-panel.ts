import type { PackagingType, Product } from "@/lib/catalogue";

// The owner's sign in shows a few of the real products as plates. This picks the first product of each packaging
// type, in catalogue order, so the composition has a dropper, a jar and a tube rather than three droppers. If there
// are fewer types than places, it fills the rest with the next products in order. The list is not changed.
export function pickPlates(products: Product[], count = 3): Product[] {
  const chosen: Product[] = [];
  const seen = new Set<PackagingType>();

  for (const product of products) {
    if (chosen.length === count) break;
    if (seen.has(product.packagingType)) continue;
    seen.add(product.packagingType);
    chosen.push(product);
  }
  for (const product of products) {
    if (chosen.length === count) break;
    if (!chosen.includes(product)) chosen.push(product);
  }
  return chosen;
}
