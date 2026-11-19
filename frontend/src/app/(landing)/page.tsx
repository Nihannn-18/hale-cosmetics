import { Suspense } from "react";

import { FeaturedProductsWithData } from "@/components/featured-products-with-data";
import { HomeHero, TrustPoints, WhatsAppBand } from "@/components/home-sections";
import { TreatmentsWithData, VisitUsWithData } from "@/components/home-with-data";

// The designed landing page (design/claude-design/.../Hale Landing.dc.html): the hero, the serums, the treatments and the
// consultation, the trust points, the WhatsApp band and Visit us. It sits in the (landing) group, which has the public header
// and footer. Each section that reads from the API loads inside its own Suspense boundary, so a slow or stopped API never
// holds up the introduction (the footer's category links work the same way), and a section whose data cannot be read leaves
// itself out instead of showing an error on the front door.
export default function LandingPage() {
  return (
    <>
      <HomeHero />
      <Suspense fallback={null}>
        <FeaturedProductsWithData />
      </Suspense>
      <Suspense fallback={null}>
        <TreatmentsWithData />
      </Suspense>
      <TrustPoints />
      <WhatsAppBand />
      <Suspense fallback={null}>
        <VisitUsWithData />
      </Suspense>
    </>
  );
}
