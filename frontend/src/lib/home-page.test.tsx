import { Children, Suspense, isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import LandingPage from "@/app/(landing)/page";
import { FeaturedProductsWithData } from "@/components/featured-products-with-data";
import { HomeHero, TrustPoints, WhatsAppBand } from "@/components/home-sections";
import { TreatmentsWithData, VisitUsWithData } from "@/components/home-with-data";

// The page only puts the sections together, so the test reads the page's own element tree: which sections, in which
// order. (The sections themselves are tested one by one in home-sections.test.tsx.)
vi.mock("@/lib/shop", () => ({ loadShopProducts: vi.fn(), loadServices: vi.fn() }));
vi.mock("@/lib/business-details", () => ({ loadBusinessDetails: vi.fn() }));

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
  it("is the design's sections in the design's order, with no sign in section (the header and footer have the sign in links)", () => {
    const types = sections().map((node) => (isValidElement(node) ? node.type : null));

    expect(types).toEqual([HomeHero, Suspense, Suspense, TrustPoints, WhatsAppBand, Suspense]);
  });

  it("loads the serums, the treatments and Visit us each inside its own Suspense, so a slow API never holds up the rest", () => {
    const all = sections();

    expect(inside(all[1])).toBe(FeaturedProductsWithData);
    expect(inside(all[2])).toBe(TreatmentsWithData);
    expect(inside(all[5])).toBe(VisitUsWithData);
  });

  it("holds back nothing while those load: each boundary has an empty fallback, so the page does not jump with a spinner", () => {
    const all = sections();

    for (const index of [1, 2, 5]) {
      expect((all[index] as ReactElement<{ fallback: unknown }>).props.fallback).toBeNull();
    }
  });
});
