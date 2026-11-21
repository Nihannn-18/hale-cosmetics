import { describe, expect, it } from "vitest";

import { PLATE_ACCENTS, plateAccent } from "@/lib/plate-accent";

// A plate has an accent colour on its label and its box (the boards give each product its own). The API has no colour field, so the
// accent is chosen from the product's name: the same name always gets the same accent, and a charcoal or kojic soap gets the colours
// its packaging has in the design.
describe("plateAccent", () => {
  it("gives the same product the same accent every time", () => {
    expect(plateAccent("Vitamin C Serum", "DROPPER")).toBe(plateAccent("Vitamin C Serum", "DROPPER"));
  });

  it("gives every product one of the design's six accents", () => {
    for (const name of ["Alpha Arbutin Serum", "Pimple Care Serum", "SPF Cream", "Whitening Face Cream", "Herbal Hair Oil", "Coconut Body Butter"]) {
      expect(PLATE_ACCENTS).toContain(plateAccent(name, "DROPPER"));
    }
  });

  it("spreads the catalogue over several accents, so a grid is not one colour", () => {
    const names = ["Vitamin C Serum", "Alpha Arbutin Serum", "Pimple Care Serum", "Rejuvenating Serum", "SPF Cream", "Whitening Face Cream", "Coconut Body Butter", "Herbal Hair Oil"];

    expect(new Set(names.map((name) => plateAccent(name, "DROPPER"))).size).toBeGreaterThanOrEqual(4);
  });

  it("dresses a charcoal soap in charcoal and a kojic soap in gold, as the design does", () => {
    expect(plateAccent("Charcoal Soap", "SOAP")).toBe("charcoal");
    expect(plateAccent("Kojic Soap", "SOAP")).toBe("gold");
  });

  it("does not depend on capitals or spaces at the ends", () => {
    expect(plateAccent("  CHARCOAL soap ", "SOAP")).toBe("charcoal");
    expect(plateAccent("  vitamin c serum", "DROPPER")).toBe(plateAccent("Vitamin C Serum ", "DROPPER"));
  });
});
