import { describe, expect, it } from "vitest";

import { isNavActive, siteNav } from "@/lib/site-nav";

// PR 2 links only to pages that exist. Consultation, Track order, Account and Cart join the
// header when their pages are built.
describe("siteNav", () => {
  it("lists Shop and Treatments, in that order", () => {
    expect(siteNav).toEqual([
      { label: "Shop", href: "/shop" },
      { label: "Treatments", href: "/treatments" },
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
