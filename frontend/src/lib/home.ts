import type { Product } from "@/lib/catalogue";

// The products in the home page's "From the shop" row. The API has no "featured" flag, so this is simply the
// first few products a customer could actually buy, in the shop's own order. A product that is out of stock stays
// in the shop but is not put on the front door.
export function featuredProducts(products: Product[], count = 4): Product[] {
  return products.filter((product) => product.inStock).slice(0, count);
}
