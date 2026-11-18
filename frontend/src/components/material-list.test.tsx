import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MaterialList } from "@/components/material-list";
import { aMaterial, aSupplier } from "@/lib/inventory-fixtures";

const view = (materials = [aMaterial()]) => renderToStaticMarkup(<MaterialList materials={materials} suppliers={[aSupplier()]} />);

// The Materials tab, as the design draws it: material, in hand, minimum, unit cost, last purchase.
describe("MaterialList", () => {
  it("says there are none, and where to add one, when the list is empty", () => {
    const html = view([]);

    expect(html).toContain("There are no raw materials yet. Choose New material to add the first.");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("Last purchase");
  });

  it("has the design's five columns in its order", () => {
    const html = view();

    const headings = ["Material", "In hand", "Minimum", "Unit cost", "Last purchase"].map((heading) => html.indexOf(`>${heading}<`));
    expect(headings.every((position) => position > -1)).toBe(true);
    expect([...headings].sort((a, b) => a - b)).toEqual(headings);
    expect(html).toContain("grid-cols-[1.8fr_1fr_1fr_1fr_1fr]");
  });

  it("shows a material's quantity, minimum, unit cost and last purchase as the design does", () => {
    const html = view([aMaterial({ currentStock: "640.000", lowStockThreshold: "400.000", lastPurchase: { purchaseDate: "2026-11-02", unitCost: "18.0000" } })]);

    expect(html).toContain(">640 g<");
    expect(html).toContain(">400 g<");
    expect(html).toContain(">Rs. 18 / g<");
    expect(html).toContain(">02 Nov 2026<");
  });

  it("writes each material's quantities in its own unit and drops zeros that mean nothing", () => {
    const html = view([
      aMaterial({ id: 1, name: "Shea butter, raw", unit: "kg", currentStock: "3.200", lowStockThreshold: "5.000", lastPurchase: { purchaseDate: "2026-10-18", unitCost: "2400.0000" } }),
      aMaterial({ id: 2, name: "Amber dropper bottles", unit: "units", currentStock: "180.000", lowStockThreshold: "300.000", lastPurchase: { purchaseDate: "2026-10-29", unitCost: "65.0000" } }),
    ]);

    expect(html).toContain(">3.2 kg<");
    expect(html).toContain(">5 kg<");
    expect(html).toContain(">Rs. 2,400 / kg<");
    expect(html).toContain(">180 units<");
    expect(html).toContain(">300 units<");
    expect(html).toContain(">Rs. 65<");
  });

  it("shows a dash for the unit cost and the date of a material that has never been bought", () => {
    const html = view([aMaterial({ lastPurchase: undefined })]);

    expect(html.match(/>—</g)).toHaveLength(2);
    expect(html).not.toContain("Rs.");
  });

  it("tints a low material gold and draws its quantity in clay, and leaves the others plain", () => {
    const html = view([aMaterial({ id: 1, name: "Low one", low: true, currentStock: "120.000" }), aMaterial({ id: 2, name: "Fine one", low: false, currentStock: "640.000" })]);

    expect(html.match(/bg-champagne-500\/6/g)).toHaveLength(1);
    expect(html).toMatch(/text-clay-700[^>]*>120 g</);
    expect(html).not.toMatch(/text-clay-700[^>]*>640 g</);
  });

  it("goes by the API's low flag and not by comparing quantities itself", () => {
    const html = view([aMaterial({ low: false, currentStock: "10.000", lowStockThreshold: "250.000" })]);

    expect(html).not.toContain("bg-champagne-500/6");
    expect(html).not.toContain("text-clay-700");
  });

  it("makes each name the button that edits that material", () => {
    const html = view([aMaterial({ id: 1, name: "Niacinamide" }), aMaterial({ id: 2, name: "White jars, 50 g" })]);

    expect(html).toMatch(/<button[^>]*aria-label="Edit Niacinamide"[^>]*>Niacinamide<\/button>/);
    expect(html).toMatch(/<button[^>]*aria-label="Edit White jars, 50 g"[^>]*>White jars, 50 g<\/button>/);
  });

  it("says when a material is switched off, and only then", () => {
    const html = view([aMaterial({ id: 1, name: "Retired", active: false }), aMaterial({ id: 2, name: "In use", active: true })]);

    expect(html.match(/Switched off/g)).toHaveLength(1);
    expect(html.indexOf("Retired")).toBeLessThan(html.indexOf("Switched off"));
    expect(html.indexOf("Switched off")).toBeLessThan(html.indexOf("In use"));
  });

  it("lists the materials in the order the API sent them", () => {
    const html = view([aMaterial({ id: 2, name: "Second" }), aMaterial({ id: 1, name: "First" })]);

    expect(html.indexOf("Second")).toBeLessThan(html.indexOf("First"));
  });

  it("scrolls sideways inside its box on a narrow screen instead of squeezing the numbers", () => {
    const html = view();

    expect(html).toContain("overflow-x-auto");
    expect(html).toContain("min-w-[640px]");
  });
});
