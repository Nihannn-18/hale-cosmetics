import { describe, expect, it } from "vitest";

import { plateTone, soapBar } from "@/lib/plate";

// The plate's background tint comes from the category (decided 2026-11-09). The API has no tone field.
describe("plateTone", () => {
  it.each([
    ["Serums", "sand"],
    ["Sun care", "champagne"],
    ["Whitening", "blush"],
    ["Blemish care", "sage"],
    ["Soaps", "champagne"],
    ["Hair", "sand"],
    ["Body", "blush"],
  ])("puts %s on %s", (category, tone) => {
    expect(plateTone(category)).toBe(tone);
  });

  it("ignores case and surrounding spaces, because the owner types category names", () => {
    expect(plateTone("  SUN CARE ")).toBe("champagne");
  });

  it("falls back to sand for a category the owner adds later", () => {
    expect(plateTone("Fragrance")).toBe("sand");
    expect(plateTone("")).toBe("sand");
  });
});

// The design shows the soap bar in front of its box in a colour that suits the soap. The API has no
// colour field, so it is read from the product name, and every other soap gets the plain bar.
describe("soapBar", () => {
  it("gives the charcoal soap a dark bar", () => {
    expect(soapBar("Charcoal Soap")).toBe("charcoal");
  });

  it("gives the kojic soap a pale gold bar", () => {
    expect(soapBar("Kojic Soap")).toBe("kojic");
  });

  it("gives any other soap the plain bar", () => {
    expect(soapBar("Goat Milk Soap")).toBe("plain");
  });

  it("ignores case", () => {
    expect(soapBar("CHARCOAL SOAP")).toBe("charcoal");
  });
});
