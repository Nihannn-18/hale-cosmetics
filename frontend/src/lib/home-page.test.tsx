import { Children, Suspense, isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import LandingPage from "@/app/(landing)/page";
import { FeaturedProductsWithData } from "@/components/featured-products-with-data";
import { BackToTop, ConsultationBand, HomeHero, Introduction, WhatsAppBand } from "@/components/home-sections";
import { HeroWithData, TreatmentsWithData, VisitUsWithData } from "@/components/home-with-data";
import { Splash } from "@/components/splash-gate";

// The page only puts the sections together, so the test reads the page's own element tree: which sections, in which
// order. (The sections themselves are tested one by one in home-sections.test.tsx.)
vi.mock("@/lib/shop", () => ({ loadShopProducts: vi.fn(), loadServices: vi.fn() }));
vi.mock("@/lib/business-details", () => ({ loadBusinessDetails: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ has: () => false }) }));

function sections(): ReactNode[] {
  const page = LandingPage() as ReactElement<{ children: ReactNode }>;
  return Children.toArray(page.props.children);
}

function inside(node: ReactNode): unknown {
  const boundary = node as ReactElement<{ children: ReactElement }>;
  expect(boundary.type).toBe(Suspense);
  return boundary.props.children.type;
}

describe("the landing page", () => {
  it("is the splash, then the design's sections in the design's order, with no sign in section (the header and footer have the sign in links)", () => {
    const types = sections().map((node) => (isValidElement(node) ? node.type : null));

    expect(types).toEqual([Splash, Suspense, Introduction, Suspense, Suspense, ConsultationBand, WhatsAppBand, Suspense, BackToTop]);
  });

  it("loads the hero, the favourites, the treatments and Visit us each inside its own Suspense, so a slow API never holds up the rest", () => {
    const all = sections();

    expect(inside(all[1])).toBe(HeroWithData);
    expect(inside(all[3])).toBe(FeaturedProductsWithData);
    expect(inside(all[4])).toBe(TreatmentsWithData);
    expect(inside(all[7])).toBe(VisitUsWithData);
  });

  it("draws the hero without its caption while its data loads, so the headline is never held up", () => {
    const fallback = (sections()[1] as ReactElement<{ fallback: ReactElement }>).props.fallback;

    expect(fallback.type).toBe(HomeHero);
    expect(fallback.props).toEqual({});
  });

  it("holds back nothing while the other sections load: each boundary has an empty fallback, so the page does not jump with a spinner", () => {
    const all = sections();

    for (const index of [3, 4, 7]) {
      expect((all[index] as ReactElement<{ fallback: unknown }>).props.fallback).toBeNull();
    }
  });
});
