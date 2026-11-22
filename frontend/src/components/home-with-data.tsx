import { HomeHero, TreatmentsSection, VisitUs } from "@/components/home-sections";
import { loadBusinessDetails } from "@/lib/business-details";
import { featuredProducts } from "@/lib/home";
import { loadServices, loadShopProducts } from "@/lib/shop";

// The landing page's sections that read from the API. A page file may export only the page itself (Next.js refuses other
// exports), so these async Server Components live here, where they can be tested. None may break the front door.

// The hero's caption counts the shop's products and shows the pictures of the first three that can be bought. If the API cannot be
// reached the hero is simply drawn without the caption.
export async function HeroWithData() {
  const result = await loadShopProducts({});
  return result.status === "ready" ? <HomeHero productCount={result.products.length} products={featuredProducts(result.products, 3)} /> : <HomeHero />;
}

// If the API cannot be reached the section has no list of services, but it still says what it says and still links to the consultation
// request.
export async function TreatmentsWithData() {
  const result = await loadServices();
  return <TreatmentsSection services={result.status === "ready" ? result.services : []} />;
}

// If the API cannot be reached, or the owner has set no address or hours, the section leaves itself out.
export async function VisitUsWithData() {
  return <VisitUs details={await loadBusinessDetails()} />;
}
