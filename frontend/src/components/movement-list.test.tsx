import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MovementList } from "@/components/movement-list";
import { aMovement } from "@/lib/inventory-fixtures";

const NOW = new Date("2026-11-18T06:00:00Z");
const view = (movements = [aMovement()]) => renderToStaticMarkup(<MovementList movements={movements} now={NOW} />);

// The Movements tab: date, material, type, change and reason.
describe("MovementList", () => {
  it("says there are none, and how one appears, when the list is empty", () => {
    const html = view([]);

    expect(html).toContain("There are no stock movements yet. Record a purchase or an adjustment and it appears here.");
    expect(html).not.toContain(">Date<");
  });

  it("has the design's five columns in its order", () => {
    const html = view();

    const headings = ["Date", "Material", "Type", "Change", "Reason"].map((heading) => html.indexOf(`>${heading}<`));
    expect(headings.every((position) => position > -1)).toBe(true);
    expect([...headings].sort((a, b) => a - b)).toEqual(headings);
    expect(html).toContain("grid-cols-[1fr_1.6fr_1fr_1fr_1.4fr]");
  });

  it("shows an adjustment as the design does: date, material, type, a minus and the reason", () => {
    const html = view([aMovement({ createdAt: "2026-10-31T10:00:00Z", material: "Alpha arbutin powder", quantityChange: "-50.000", reason: "Spillage during filling" })]);

    expect(html).toContain(">31 Oct<");
    expect(html).toContain(">Alpha arbutin powder<");
    expect(html).toContain(">Adjustment<");
    expect(html).toContain(">− 50 g<");
    expect(html).toContain(">Spillage during filling<");
  });

  it("shows a purchase as a gain in forest green, with a dash for the reason it has none of", () => {
    const html = view([aMovement({ type: "PURCHASE", material: "Virgin coconut oil", unit: "l", quantityChange: "10.000", reason: undefined, purchaseId: 5, createdAt: "2026-11-04T05:00:00Z" })]);

    expect(html).toContain(">Purchase<");
    expect(html).toMatch(/text-forest-700[^>]*>\+ 10 l</);
    expect(html).toContain(">04 Nov<");
    expect(html).toMatch(/>—<\/div>/);
  });

  it("draws a loss in clay and a gain in forest, whatever the type", () => {
    const html = view([aMovement({ id: 1, quantityChange: "-1.800", unit: "kg" }), aMovement({ id: 2, quantityChange: "20.000", unit: "g" })]);

    expect(html).toMatch(/text-clay-700[^>]*>− 1.8 kg</);
    expect(html).toMatch(/text-forest-700[^>]*>\+ 20 g</);
  });

  it("adds the year to a movement of another year", () => {
    const html = view([aMovement({ createdAt: "2025-11-04T05:00:00Z" })]);

    expect(html).toContain(">04 Nov 2025<");
  });

  it("never shows a movement as used in a batch (rule R5): only purchases and adjustments exist", () => {
    const html = view([aMovement({ type: "PURCHASE", quantityChange: "5.000" }), aMovement({ id: 10, type: "ADJUSTMENT" })]);

    expect(html).not.toMatch(/Used in batch/i);
    expect(html).not.toMatch(/consum|usage/i);
  });

  it("lists the movements in the order the API sent them, newest first", () => {
    const html = view([aMovement({ id: 2, reason: "Second" }), aMovement({ id: 1, reason: "First" })]);

    expect(html.indexOf("Second")).toBeLessThan(html.indexOf("First"));
  });
});
