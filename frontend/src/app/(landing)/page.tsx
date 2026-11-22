import { Suspense } from "react";

import { FeaturedProductsWithData } from "@/components/featured-products-with-data";
import { BackToTop, ConsultationBand, HomeHero, Introduction, WhatsAppBand } from "@/components/home-sections";
import { HeroWithData, TreatmentsWithData, VisitUsWithData } from "@/components/home-with-data";
import { Splash } from "@/components/splash-gate";

// The landing page of the v2 design (design/claude-design-v2/Public-v2-Landing-1440.dc.html): a photograph hero, the introduction, the
// shop's favourites, Hale Aesthetic, the closing band, the WhatsApp band and Visit us. It sits in the (landing) group, which has the
// public header and footer. Each section that reads from the API loads inside its own Suspense boundary, so a slow or stopped API never
// holds up the hero (the footer's category links work the same way), and a section whose data cannot be read leaves itself out instead
// of showing an error on the front door. The splash comes first: for a visitor who has not seen it this session it is the cover over
// the page from the first paint (see splash-gate.tsx).
export default function LandingPage() {
  return (
    <>
      <Splash />
      <Suspense fallback={<HomeHero />}>
        <HeroWithData />
      </Suspense>
      <Introduction />
      <Suspense fallback={null}>
        <FeaturedProductsWithData />
      </Suspense>
      <Suspense fallback={null}>
        <TreatmentsWithData />
      </Suspense>
      <ConsultationBand />
      <WhatsAppBand />
      <Suspense fallback={null}>
        <VisitUsWithData />
      </Suspense>
      <BackToTop />
    </>
  );
}
