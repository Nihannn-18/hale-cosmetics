import { describe, expect, it } from "vitest";

import { isNavActive, siteNav } from "@/lib/site-nav";

// The header links only to pages that exist. Consultation joins when its page is built.
describe("siteNav", () => {
  it("lists Shop, Treatments and Track order, in the design's order", () => {
    expect(siteNav).toEqual([
      { label: "Shop", href: "/shop" },
      { label: "Treatments", href: "/treatments" },
      { label: "Track order", href: "/track" },
    ]);
  });
});

describe("isNavActive", () => {
  it("is active on the page itself", () => {
    expect(isNavActive("/shop", "/shop")).toBe(true);
  });

  it("stays active on pages below it, so a product keeps Shop underlined", () => {
    expect(isNavActive("/shop/4", "/shop")).toBe(true);
  });

  it("is not active on another page", () => {
    expect(isNavActive("/treatments", "/shop")).toBe(false);
  });

  it("does not match a different page that only starts with the same letters", () => {
    expect(isNavActive("/shopping", "/shop")).toBe(false);
  });
});
