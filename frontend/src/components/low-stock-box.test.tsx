import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LowStockBox } from "@/components/low-stock-box";
import { aMaterial } from "@/lib/inventory-fixtures";

const view = (materials = [aMaterial({ low: true, currentStock: "120.000" })]) => renderToStaticMarkup(<LowStockBox materials={materials} />);

// The Low stock tab: the design's sand box with a gold edge.
describe("LowStockBox", () => {
  it("says nothing is low when the list is empty, and draws no box", () => {
    const html = view([]);

    expect(html).toContain("Nothing is at or below its minimum.");
    expect(html).not.toContain("border-champagne-100");
  });

  it("counts in its heading, in words as the design does", () => {
    const four = ["a", "b", "c", "d"].map((name, index) => aMaterial({ id: index + 1, name, low: true }));

    expect(view(four)).toContain("Four materials are at or below their minimum");
    expect(view([aMaterial({ low: true })])).toContain("One material is at or below its minimum");
  });

  it("draws the design's box: a gold edge, sand fill, 4px corners", () => {
    const html = view();

    expect(html).toContain("border-champagne-100");
    expect(html).toContain("bg-sand-75");
    expect(html).toContain("rounded-md");
  });

  it("lists each material with what is left and its minimum, in clay", () => {
    const html = view([
      aMaterial({ id: 1, name: "Alpha arbutin powder", unit: "g", currentStock: "120.000", lowStockThreshold: "250.000" }),
      aMaterial({ id: 2, name: "Shea butter, raw", unit: "kg", currentStock: "3.200", lowStockThreshold: "5.000" }),
    ]);

    expect(html).toContain(">Alpha arbutin powder<");
    expect(html).toMatch(/text-clay-700[^>]*>120 g left · min 250 g</);
    expect(html).toContain(">Shea butter, raw<");
    expect(html).toMatch(/text-clay-700[^>]*>3.2 kg left · min 5 kg</);
  });

  it("lists the materials in the order the API sent them", () => {
    const html = view([aMaterial({ id: 2, name: "Second" }), aMaterial({ id: 1, name: "First" })]);

    expect(html.indexOf("Second")).toBeLessThan(html.indexOf("First"));
  });
});
