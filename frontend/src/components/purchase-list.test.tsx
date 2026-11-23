import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PurchaseList } from "@/components/purchase-list";
import { aMaterial, aPurchase, aSupplier } from "@/lib/inventory-fixtures";

const purchases = [
  aPurchase({ id: 3, purchaseDate: "2026-12-02", material: "Vitamin C powder", unit: "g", supplier: { id: 5, name: "Kandy Glass" }, quantity: "200.000", unitCost: "72.0000", totalCost: "14400.00" }),
  aPurchase({ id: 2, purchaseDate: "2026-12-02", material: "Dropper bottles, amber", unit: "units", supplier: undefined, quantity: "200.000", unitCost: "95.0000", totalCost: "19000.00" }),
  aPurchase({ id: 1, purchaseDate: "2026-11-18", material: "Soap base, white", unit: "kg", quantity: "6.000", unitCost: "1900.0000", totalCost: "11400.00" }),
];

type Props = Parameters<typeof PurchaseList>[0];
const list = (overrides: Partial<Props> = {}) =>
  renderToStaticMarkup(
    <PurchaseList purchases={purchases} month="2026-12" current="2026-12" total="33400.00" materials={[aMaterial()]} suppliers={[aSupplier()]} {...overrides} />,
  );

// The Purchases tab (Admin-v2-Materials): the month pills and Record a purchase, then a card with the shared table and the month's total.
describe("PurchaseList, the pills", () => {
  it("are this month, the month before, the one before that and All, each a link to its own view", () => {
    const html = list();

    for (const [label, href] of [
      ["December", "/admin/materials?tab=purchases&amp;month=2026-12"],
      ["November", "/admin/materials?tab=purchases&amp;month=2026-11"],
      ["October", "/admin/materials?tab=purchases&amp;month=2026-10"],
      ["All", "/admin/materials?tab=purchases&amp;month=all"],
    ]) {
      expect(html, label).toMatch(new RegExp(`<a [^>]*class="press inline-flex h-pill[^"]*"[^>]*href="${href.replace("?", "\\?")}"[^>]*>${label}</a>`));
    }
    expect(html).toContain('aria-label="Filter purchases by month"');
  });

  it("mark the chosen month, and only that one, and All when everything is chosen", () => {
    expect(list().match(/aria-current="true"/g)).toHaveLength(1);
    expect(list()).toMatch(/aria-current="true"[^>]*>December</);
    expect(list({ month: "all", total: null })).toMatch(/aria-current="true"[^>]*>All</);
    expect(list({ month: "2026-11" })).toMatch(/aria-current="true"[^>]*>November</);
  });

  it("draw no counts: the API sends a page at a time", () => {
    expect(list()).not.toContain("opacity-60");
  });

  it("have Record a purchase at the right, an ink pill", () => {
    expect(list()).toMatch(/<button [^>]*class="[^"]*bg-ink[^"]*"[^>]*>Record a purchase<\/button>/);
  });
});

describe("PurchaseList, the table", () => {
  it("has the board's columns in its order", () => {
    const html = list();
    const headings = ["Date", "Material", "Supplier", "Quantity", "Unit cost", "Total"].map((heading) => html.indexOf(`>${heading}</th>`));

    expect(headings.every((position) => position > -1)).toBe(true);
    expect([...headings].sort((a, b) => a - b)).toEqual(headings);
  });

  it("sits in a card, in the shared table, with rows that open nothing", () => {
    const html = list();

    expect(html).toContain("overflow-hidden rounded-card border border-line-1 bg-paper");
    expect(html).toContain("<table");
    expect(html).not.toContain("cursor-pointer");
  });

  it("shows the whole date in grey, the material in medium weight and the supplier, with a dash where there is none", () => {
    const html = list();

    expect(html).toMatch(/whitespace-nowrap text-ink-3">02 Dec 2026</);
    expect(html).toMatch(/font-medium">Vitamin C powder</);
    expect(html).toContain(">Kandy Glass<");
    expect(html).toMatch(/whitespace-nowrap text-ink-2">—</);
  });

  it("writes the quantity in the material's own unit, and the unit cost and the total as the API worked them out", () => {
    const html = list();

    expect(html).toContain(">200 g<");
    expect(html).toContain(">200 units<");
    expect(html).toContain(">6 kg<");
    expect(html).toContain(">Rs. 72 / g<");
    expect(html).toContain(">Rs. 95<");
    expect(html).toContain(">Rs. 1,900 / kg<");
    expect(html).toMatch(/text-right font-medium">Rs\. 14,400</);
    expect(html).toContain(">Rs. 19,000<");
    expect(html).toContain(">Rs. 11,400<");
  });

  it("keeps the order the API sent: newest first", () => {
    const html = list();

    expect(html.indexOf("Vitamin C powder")).toBeLessThan(html.indexOf("Dropper bottles"));
    expect(html.indexOf("Dropper bottles")).toBeLessThan(html.indexOf("Soap base"));
  });
});

describe("PurchaseList, the month's total", () => {
  it("is the API's own figure from the report, last, with 'December so far' while the month is still going", () => {
    const html = list();

    expect(html).toMatch(/<tfoot[^>]*>[\s\S]*December so far[\s\S]*Rs\. 33,400/);
    expect(html).toMatch(/<td colSpan="5"[^>]*>December so far<\/td>/);
    expect(html).toMatch(/<td [^>]*font-semibold[^>]*>Rs\. 33,400<\/td>/);
  });

  it("is the month's name alone once the month is over", () => {
    expect(list({ month: "2026-11", total: "11400.00" })).toMatch(/<td colSpan="5"[^>]*>November<\/td>/);
  });

  it("adds nothing up itself: it shows the figure it is given, not the rows' sum", () => {
    expect(list({ total: "99999.00" })).toContain(">Rs. 99,999<");
    expect(list({ total: "99999.00" })).not.toContain("44,800");
  });

  it("is left out for All, and when the report could not be read", () => {
    expect(list({ month: "all", total: null })).not.toContain("<tfoot");
    expect(list({ total: null })).not.toContain("<tfoot");
  });
});

describe("PurchaseList, around the table", () => {
  it("says under the table that a purchase cannot be edited and how a wrong one is put right, with a link to the movements", () => {
    const html = list();

    expect(html).toContain("A purchase adds to stock and to the monthly report. It cannot be edited or deleted: a wrong one is put right with an adjustment that says why.");
    expect(html).toMatch(/<a [^>]*href="\/admin\/materials\?tab=movements"[^>]*>See Stock movements<\/a>/);
  });

  it("says there are no purchases in the month, and what to try, with no table", () => {
    const html = list({ purchases: [], total: null, month: "2026-10" });

    expect(html).toContain("No purchases in October");
    expect(html).toContain("Try another month, or record a purchase.");
    expect(html).not.toContain("<table");
  });

  it("says there are no purchases at all, and how they appear", () => {
    const html = list({ purchases: [], total: null, month: "all" });

    expect(html).toContain("No purchases yet");
    expect(html).toContain("Record what you buy, and it appears here and in the report.");
  });

  it("still has the pills and Record a purchase when there is nothing to show", () => {
    const html = list({ purchases: [], total: null });

    expect(html).toContain('aria-label="Filter purchases by month"');
    expect(html).toContain("Record a purchase");
  });
});

describe("PurchaseList, escaping", () => {
  it("prints a material's name as text, never as markup", () => {
    const html = list({ purchases: [aPurchase({ material: "<b>Bold</b>" })] });

    expect(html).not.toContain("<b>Bold");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt;");
  });
});
