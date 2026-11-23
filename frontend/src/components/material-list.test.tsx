import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MaterialList } from "@/components/material-list";
import { aMaterial, aSupplier } from "@/lib/inventory-fixtures";
import type { RawMaterial } from "@/lib/inventory";

const materials: RawMaterial[] = [
  aMaterial({ id: 1, name: "Kojic acid powder", unit: "g", supplier: { id: 4, name: "Colombo Botanicals" }, currentStock: "2.000", lowStockThreshold: "5.000", low: true, lastPurchase: { purchaseDate: "2026-11-18", unitCost: "4200.0000" } }),
  aMaterial({ id: 2, name: "Dropper bottles, amber", unit: "units", supplier: { id: 5, name: "Kandy Jars" }, currentStock: "240.000", lowStockThreshold: "100.000", low: false, lastPurchase: { purchaseDate: "2026-12-02", unitCost: "95.0000" } }),
  aMaterial({ id: 3, name: "Shea butter, raw", unit: "kg", supplier: undefined, currentStock: "9.000", lowStockThreshold: "3.000", low: false, lastPurchase: undefined }),
  aMaterial({ id: 4, name: "Old wax", unit: "kg", currentStock: "1.000", lowStockThreshold: "3.000", active: false, low: false }),
];

const list = (items = materials) => renderToStaticMarkup(<MaterialList materials={items} suppliers={[aSupplier()]} />);

// The Materials tab (Admin-v2-Materials): a line, Add a material, then a card with the shared table. Every figure is the API's own.
describe("MaterialList, above the table", () => {
  it("says how many are below the level the owner set, from the API's own low flags", () => {
    expect(list()).toContain(">One is below the level you set.<");
    expect(list([aMaterial({ low: true }), aMaterial({ id: 2, low: true }), aMaterial({ id: 3, low: false })])).toContain(">Two are below the level you set.<");
    expect(list([aMaterial({ low: false })])).toContain(">Nothing is below the level you set.<");
  });

  it("has Add a material at the right, an ink pill", () => {
    expect(list()).toMatch(/<button [^>]*class="[^"]*bg-ink[^"]*"[^>]*>Add a material<\/button>/);
  });
});

describe("MaterialList, the table", () => {
  it("has the board's columns in its order, and a hidden one for the chip", () => {
    const html = list();
    const headings = ["Material", "Supplier", "In stock", "Low at", "Level", "Last bought"].map((heading) => html.indexOf(`>${heading}</th>`));

    expect(headings.every((position) => position > -1)).toBe(true);
    expect([...headings].sort((a, b) => a - b)).toEqual(headings);
    expect(html).toContain('<span class="sr-only">State</span>');
  });

  it("sits in a card, in the shared table", () => {
    const html = list();

    expect(html).toContain("overflow-hidden rounded-card border border-line-1 bg-paper");
    expect(html).toContain("<table");
  });

  it("makes each name the button that adjusts that material's stock, stretched over its row", () => {
    const html = list();

    for (const material of materials) {
      expect(html, material.name).toMatch(new RegExp(`<button [^>]*aria-label="Adjust stock for ${material.name.replace(/[,.]/g, "\\$&")}"[^>]*>${material.name.replace(/[,.]/g, "\\$&")}</button>`));
    }
    expect(html.match(/after:absolute after:inset-0/g)).toHaveLength(materials.length);
    expect(html).toContain("relative cursor-pointer");
  });

  it("gives each row a small Edit above that button, for what the board does not offer", () => {
    const html = list();

    for (const material of materials) expect(html, material.name).toMatch(new RegExp(`<button [^>]*aria-label="Edit ${material.name.replace(/[,.]/g, "\\$&")}"[^>]*>Edit</button>`));
    expect(html).toContain("relative z-10");
  });

  it("shows the unit under the name, small and grey", () => {
    expect(list()).toMatch(/<div class="text-\[12px\] text-ink-3">units · /);
  });

  it("shows the supplier, and a dash where there is none", () => {
    const html = list();

    expect(html).toContain(">Colombo Botanicals<");
    expect(html).toContain(">Kandy Jars<");
    expect(html).toMatch(/whitespace-nowrap text-ink-2">—</);
  });

  it("writes each quantity in its own unit and drops zeros that mean nothing", () => {
    const html = list();

    expect(html).toContain(">2 g<");
    expect(html).toContain(">5 g<");
    expect(html).toContain(">240 units<");
    expect(html).toContain(">100 units<");
    expect(html).toContain(">9 kg<");
    expect(html).not.toContain("240.000");
  });

  it("draws what is low in clay and bold, and everything else plain", () => {
    const html = list();

    expect(html).toMatch(/whitespace-nowrap text-right font-bold text-clay">2 g</);
    expect(html).not.toMatch(/font-bold text-clay">240 units</);
    expect(html.match(/font-bold text-clay/g)).toHaveLength(1);
  });

  it("shows Low at in grey, and when it was last bought as a whole date, with a dash for a material never bought", () => {
    const html = list();

    expect(html).toMatch(/text-right text-ink-3">5 g</);
    expect(html).toContain(">18 Nov 2026<");
    expect(html).toContain(">02 Dec 2026<");
    expect(html).toMatch(/text-right text-ink-3">—</);
  });

  it("draws a bar for each material, as long as its stock against three times its minimum, clay when low and ink otherwise", () => {
    const html = list();

    expect(html).toContain("width:13%");
    expect(html).toContain("width:80%");
    expect(html).toContain("width:100%");
    expect(html.match(/block h-full rounded-pill bg-clay/g)).toHaveLength(1);
    expect(html.match(/block h-full rounded-pill bg-ink/g)).toHaveLength(3);
  });

  it("hides the bar from a screen reader, and when the rows stack", () => {
    const html = list();

    expect(html.match(/<span aria-hidden="true" class="block h-2 overflow-hidden rounded-pill bg-line-soft">/g)).toHaveLength(materials.length);
    expect(html).toMatch(/<td class="[^"]*@max-\[900px\]\/page:hidden"><span aria-hidden="true" class="block h-2/);
  });

  it("says each material's state as a small chip: Low, Fine, or Switched off, and never Getting low", () => {
    const html = list();
    const chip = (word: string) => [...html.matchAll(new RegExp(`<span class="([^"]*)">${word}</span>`, "g"))].map((match) => match[1]);

    expect(chip("Low")).toHaveLength(1);
    expect(chip("Fine")).toHaveLength(2);
    expect(chip("Switched off")).toHaveLength(1);
    expect(chip("Low")[0]).toContain("bg-paper text-clay");
    expect(chip("Fine")[0]).toContain("bg-green-tint text-green");
    expect(chip("Switched off")[0]).toContain("bg-paper-3");
    expect(chip("Fine")[0]).toContain("h-6 px-2.5 text-[12px]");
    expect(html).not.toContain("Getting low");
  });

  it("keeps the order the API sent", () => {
    const html = list();

    expect(html.indexOf("Kojic acid powder")).toBeLessThan(html.indexOf("Dropper bottles"));
    expect(html.indexOf("Dropper bottles")).toBeLessThan(html.indexOf("Shea butter"));
  });
});

describe("MaterialList, when there are none", () => {
  it("says so, with no table, and still lets the first be added", () => {
    const html = list([]);

    expect(html).toContain("No raw materials yet");
    expect(html).toContain("Add what you buy to make your products, then record what you buy of it.");
    expect(html).not.toContain("<table");
    expect(html).toContain("Add a material");
    expect(html).not.toContain("below the level you set");
  });
});

describe("MaterialList, escaping", () => {
  it("prints a name as text, never as markup", () => {
    const html = list([aMaterial({ name: "<b>Bold</b>" })]);

    expect(html).not.toContain("<b>Bold");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt;");
  });
});

// The purchase shortcut (decided with the developer on 2026-11-23): a material that is running low can be bought from its row.
describe("MaterialList, the low rows", () => {
  const html = renderToStaticMarkup(<MaterialList materials={materials} suppliers={[aSupplier()]} />);

  it("puts Record a purchase, named with the material, on a low material only", () => {
    expect(html).toContain('aria-label="Record a purchase of Kojic acid powder"');
    expect(html.match(/aria-label="Record a purchase of /g)).toHaveLength(materials.filter((material) => material.low).length);
  });

  it("tints a low material's row as a waiting row and no other", () => {
    expect(html.match(/<tr class="[^"]*bg-amber-tint/g)).toHaveLength(materials.filter((material) => material.low).length);
  });

  it("lifts the button over the row's stretched button, in the ink pill", () => {
    expect(html).toMatch(/aria-label="Record a purchase of Kojic acid powder"[^>]*class="[^"]*relative z-10[^"]*bg-ink/);
  });
});

