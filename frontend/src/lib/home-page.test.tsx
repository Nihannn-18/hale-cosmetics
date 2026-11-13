import { Children, Suspense, isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import HomePage from "@/app/(site)/page";
import { FeaturedProductsWithData } from "@/components/featured-products-with-data";
import { HomeContact, HomeHero, SignInChoices } from "@/components/home-sections";

// The page only puts the sections together, so the test reads the page's own element tree: which sections, in which
// order. (The sections themselves are tested one by one in home-sections.test.tsx.)
vi.mock("@/lib/shop", () => ({ loadShopProducts: vi.fn() }));

function sections(): ReactNode[] {
  const page = HomePage() as ReactElement<{ children: ReactNode }>;
  return Children.toArray(page.props.children);
}

describe("the home page", () => {
  it("shows the introduction first, the sign in choices straight after it, and the contact line last", () => {
    const types = sections().map((node) => (isValidElement(node) ? node.type : null));

    expect(types).toEqual([HomeHero, SignInChoices, Suspense, HomeContact]);
  });

  it("loads the products inside their own Suspense, so a slow API never holds up the rest", () => {
    const boundary = sections()[2] as ReactElement<{ children: ReactElement }>;

    expect(boundary.type).toBe(Suspense);
    expect(boundary.props.children.type).toBe(FeaturedProductsWithData);
  });
});
