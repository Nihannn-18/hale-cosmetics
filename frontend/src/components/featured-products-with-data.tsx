import { FeaturedProducts } from "@/components/home-sections";
import { featuredProducts } from "@/lib/home";
import { loadShopProducts } from "@/lib/shop";

// Reads the shop's products for the home page's "From the shop" row. A page file may export only the page itself
// (Next.js refuses other exports), so this async Server Component lives here, where it can be tested. If the API
// cannot be reached the row gets no products and leaves itself out, so the front door never shows an error.
export async function FeaturedProductsWithData() {
  const result = await loadShopProducts({});
  return <FeaturedProducts products={result.status === "ready" ? featuredProducts(result.products) : []} />;
}
