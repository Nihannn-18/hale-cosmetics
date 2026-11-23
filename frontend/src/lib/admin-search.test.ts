import { describe, expect, it } from "vitest";

import { foundWords, parseSearch, searchAllHref, SEARCH_SHOWN } from "@/lib/admin-search";

describe("parseSearch", () => {
  it("is what was typed, trimmed", () => {
    expect(parseSearch("  ORD-000012 ")).toBe("ORD-000012");
    expect(parseSearch("Nethmi")).toBe("Nethmi");
  });

  it("is nothing when nothing was typed", () => {
    expect(parseSearch(undefined)).toBeUndefined();
    expect(parseSearch("")).toBeUndefined();
    expect(parseSearch("   ")).toBeUndefined();
  });

  it("takes the first when the address repeats it, and cuts a very long one to what the lists accept", () => {
    expect(parseSearch(["a", "b"])).toBe("a");
    expect(parseSearch("x".repeat(500))).toHaveLength(100);
  });
});

describe("searchAllHref", () => {
  it("goes to the whole list of that kind with the same search", () => {
    expect(searchAllHref("orders", "Nethmi")).toBe("/admin/orders?q=Nethmi");
    expect(searchAllHref("invoices", "HC-0007")).toBe("/admin/invoices?q=HC-0007");
    expect(searchAllHref("customers", "077 123")).toBe("/admin/customers?q=077+123");
  });
});

describe("foundWords", () => {
  it("says how many were found, and how many are shown when there are more", () => {
    expect(foundWords(2, 2, false)).toBe("2 found");
    expect(foundWords(SEARCH_SHOWN, 12, false)).toBe("12 found, showing 5");
  });

  it("says that there may be more when the first page was full and more pages follow", () => {
    expect(foundWords(SEARCH_SHOWN, 20, true)).toBe("20+ found");
  });
});
