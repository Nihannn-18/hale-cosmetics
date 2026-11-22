import { describe, expect, it } from "vitest";

import { isNavActive, siteNav } from "@/lib/site-nav";

// The header links only to pages that exist.
describe("siteNav", () => {
  it("lists Home, Shop, Treatments, Consultation and Track order, in the design's order", () => {
    expect(siteNav).toEqual([
      { label: "Home", href: "/" },
      { label: "Shop", href: "/shop" },
      { label: "Treatments", href: "/treatments" },
      { label: "Consultation", href: "/consultation" },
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

  it("keeps Consultation underlined on the request received page below it", () => {
    expect(isNavActive("/consultation/sent", "/consultation")).toBe(true);
    expect(isNavActive("/consultation", "/treatments")).toBe(false);
  });

  it("keeps Home for the landing page alone, because every page is below /", () => {
    expect(isNavActive("/", "/")).toBe(true);
    expect(isNavActive("/shop", "/")).toBe(false);
    expect(isNavActive("/track", "/")).toBe(false);
  });

  it("does not match a different page that only starts with the same letters", () => {
    expect(isNavActive("/shopping", "/shop")).toBe(false);
  });
});
