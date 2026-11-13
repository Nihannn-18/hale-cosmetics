import { Suspense } from "react";

import { FeaturedProductsWithData } from "@/components/featured-products-with-data";
import { HomeContact, HomeHero, SignInChoices } from "@/components/home-sections";

// The front door. It replaces the phase 1 "API is running" holding page, and it sits in the (site) group so it
// has the public header and footer like every other public page. The products load inside their own Suspense
// boundary, so a slow or stopped API never holds up the introduction or the sign in choices (the footer's
// category links work the same way).
export default function HomePage() {
  return (
    <>
      <HomeHero />
      <SignInChoices />
      <Suspense fallback={null}>
        <FeaturedProductsWithData />
      </Suspense>
      <HomeContact />
    </>
  );
}
