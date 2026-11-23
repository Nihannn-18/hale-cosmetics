import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MovementList } from "@/components/movement-list";
import { aMovement } from "@/lib/inventory-fixtures";

const movements = [
  aMovement({ id: 4, material: "Vitamin C powder", unit: "g", type: "PURCHASE", quantityChange: "200.000", reason: undefined, createdAt: "2026-12-02T05:50:00Z" }),
  aMovement({ id: 3, material: "Printed boxes, serum", unit: "units", type: "ADJUSTMENT", quantityChange: "-14.000", reason: "Counted and corrected", createdAt: "2026-11-26T09:42:00Z" }),
  aMovement({ id: 2, material: "Soap base, white", unit: "kg", type: "ADJUSTMENT", quantityChange: "1.500", reason: "Opening stock", createdAt: "2026-11-18T07:00:00Z" }),
];

const list = (items = movements) => renderToStaticMarkup(<MovementList movements={items} />);

// The Stock movements tab (Admin-v2-Materials): every change to what is in hand, newest first, in a card with the shared table.
describe("MovementList", () => {
  it("has the columns the API can fill, in the board's order: When, Material, What happened, Change", () => {
    const html = list();
    const headings = ["When", "Material", "What happened", "Change"].map((heading) => html.indexOf(`>${heading}</th>`));

    expect(headings.every((position) => position > -1)).toBe(true);
    expect([...headings].sort((a, b) => a - b)).toEqual(headings);
  });

  it("draws no Left or By: a movement carries neither the quantity left nor who made it", () => {
    const html = list();

    expect(html).not.toContain(">Left<");
    expect(html).not.toContain(">By<");
    expect(html).not.toContain("[OWNER NAME]");
  });

  it("sits in a card, in the shared table", () => {
    const html = list();

    expect(html).toContain("overflow-hidden rounded-card border border-line-1 bg-paper");
    expect(html).toContain("<table");
  });

  it("writes when in the mono face, the whole day and the time on Colombo's clock", () => {
    const html = list();

    expect(html).toMatch(/font-ref text-\[12px\] text-ink-3">02 Dec 2026 11\.20</);
    expect(html).toContain(">26 Nov 2026 15.12<");
  });

  it("says a purchase was recorded and, for an adjustment, why it was made", () => {
    const html = list();

    expect(html).toContain(">Purchase recorded<");
    expect(html).toContain(">Counted and corrected<");
    expect(html).toContain(">Opening stock<");
    expect(html).not.toContain("Used in a batch");
  });

  it("draws a gain in green and a loss in clay, bold, with a real minus sign and the unit", () => {
    const html = list();

    expect(html).toMatch(/text-right font-semibold text-green">\+ 200 g</);
    expect(html).toMatch(/text-right font-semibold text-clay">− 14 units</);
    expect(html).toMatch(/text-green">\+ 1\.5 kg</);
  });

  it("keeps the order the API sent: newest first", () => {
    const html = list();

    expect(html.indexOf("Vitamin C powder")).toBeLessThan(html.indexOf("Printed boxes"));
    expect(html.indexOf("Printed boxes")).toBeLessThan(html.indexOf("Soap base"));
  });

  it("says under the table that nothing in it can be edited, as the board does", () => {
    expect(list()).toContain(
      "Every change to a quantity lands here, including the ones made by recording a purchase. Nothing in this table can be edited — a mistake is corrected with another adjustment, so the history stays true.",
    );
  });

  it("says there are none, and how one appears, when the list is empty, with no table and no note", () => {
    const html = list([]);

    expect(html).toContain("No stock movements yet");
    expect(html).toContain("Record a purchase or an adjustment and it appears here.");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("Nothing in this table can be edited");
  });

  it("prints a reason as text, never as markup", () => {
    const html = list([aMovement({ reason: "<script>alert(1)</script>" })]);

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
