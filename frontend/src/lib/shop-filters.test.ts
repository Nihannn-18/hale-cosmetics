import { describe, expect, it } from "vitest";

import { parseShopFilters, shopHref } from "@/lib/shop-filters";

// The shop filters live in the address (/shop?category=3&q=serum), so a filtered view can be shared
// and works without JavaScript. Whatever arrives in the address is untrusted: bad values are dropped.
describe("parseShopFilters", () => {
  it("reads a category id and a search word", () => {
    expect(parseShopFilters({ category: "3", q: "serum" })).toEqual({ category: 3, q: "serum" });
  });

  it("returns no filters for an empty address", () => {
    expect(parseShopFilters({})).toEqual({});
  });

  it("trims the search text and drops it when it is blank", () => {
    expect(parseShopFilters({ q: "  serum  " })).toEqual({ q: "serum" });
    expect(parseShopFilters({ q: "   " })).toEqual({});
    expect(parseShopFilters({ q: "" })).toEqual({});
  });

  it("cuts a very long search at 100 characters", () => {
    expect(parseShopFilters({ q: "a".repeat(150) }).q).toHaveLength(100);
  });

  it.each(["abc", "0", "-2", "1.5", "3; DROP TABLE products", "", "007"])("ignores the category %j", (category) => {
    expect(parseShopFilters({ category })).toEqual({});
  });

  it("uses the first value when a parameter is repeated", () => {
    expect(parseShopFilters({ category: ["2", "5"], q: ["soap", "oil"] })).toEqual({ category: 2, q: "soap" });
  });
});

describe("shopHref", () => {
  it("links to the plain shop when there are no filters", () => {
    expect(shopHref({})).toBe("/shop");
  });

  it("puts the filters in the address", () => {
    expect(shopHref({ category: 3 })).toBe("/shop?category=3");
    expect(shopHref({ q: "serum" })).toBe("/shop?q=serum");
    expect(shopHref({ category: 3, q: "serum" })).toBe("/shop?category=3&q=serum");
  });

  it("encodes the search text", () => {
    expect(shopHref({ q: "a&b c" })).toBe("/shop?q=a%26b+c");
  });
});
