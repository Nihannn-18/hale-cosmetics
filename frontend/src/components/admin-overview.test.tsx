import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminOverview } from "@/components/admin-overview";
import { aMaterial } from "@/lib/inventory-fixtures";
import { aSummary } from "@/lib/overview-fixtures";
import type { TodayRow } from "@/lib/overview";

const ROWS: TodayRow[] = [
  { id: 17, who: "Imali Gunasekara", what: "Lip Blushing · Room 1", time: "14.00", status: "CONFIRMED" },
  { id: 18, who: "Ruwani Alwis", what: "Hydra Facial · Room 2", time: "15.30", status: "CONFIRMED" },
];
const LOW = [
  aMaterial({ id: 1, name: "Alpha arbutin powder", currentStock: "120.000", lowStockThreshold: "200.000", unit: "g" }),
  aMaterial({ id: 2, name: "Amber dropper bottles", currentStock: "40.000", lowStockThreshold: "100.000", unit: "units" }),
];

type Props = Parameters<typeof AdminOverview>[0];
const overview = (overrides: Partial<Props> = {}) =>
  renderToStaticMarkup(<AdminOverview summary={aSummary()} today={ROWS} lowStock={LOW} {...overrides} />);

// The Overview of the dashboard design: "Needs your attention" with five tiles, then Today's appointments and Low stock side by side.
// Every number is the API's own.
describe("AdminOverview tiles", () => {
  it("has the design's heading in the display face, as an h2 under the dashboard's own h1 (the top bar's page title)", () => {
    expect(overview()).toMatch(/<h2 [^>]*font-display[^>]*>Needs your attention<\/h2>/);
    expect(overview()).not.toContain("<h1");
  });

  it("has the five tiles, each a link to its page", () => {
    const html = overview();

    expect(html).toMatch(/<a [^>]*href="\/admin\/appointments\?status=REQUESTED"[^>]*>/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/orders\?status=PLACED"[^>]*>/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/materials\?tab=low-stock"[^>]*>/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/invoices"[^>]*>/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/calendar\?view=day"[^>]*>/);
  });

  it("shows each tile's label, number and note", () => {
    const html = overview();

    for (const label of ["Awaiting confirmation", "New orders", "Low stock", "Unpaid invoices", "Today&#x27;s appointments"]) {
      expect(html, label).toContain(`>${label}<`);
    }
    expect(html).toContain(">Appointment requests<");
    expect(html).toContain(">Placed, not yet confirmed<");
    expect(html).toContain(">Raw materials at or below minimum<");
    expect(html).toContain(">Rs. 24,400 outstanding<");
    expect(html).toContain(">Confirmed for today<");
  });

  it("shows the numbers the API gave, in the display face", () => {
    const html = overview({ summary: aSummary({ appointmentsAwaitingConfirmation: 7, ordersAwaitingConfirmation: 5, lowStockMaterials: 9, todaysConfirmedAppointments: 3, unpaidInvoices: { count: 11, amountOutstanding: "100.00" } }) });

    for (const count of [7, 5, 9, 11, 3]) expect(html, String(count)).toMatch(new RegExp(`<div class="[^"]*font-display[^"]*">${count}</div>`));
  });

  it("colours each number as the design does", () => {
    const html = overview({ summary: aSummary({ appointmentsAwaitingConfirmation: 41, ordersAwaitingConfirmation: 42, lowStockMaterials: 43, todaysConfirmedAppointments: 45, unpaidInvoices: { count: 44, amountOutstanding: "1.00" } }) });

    expect(html).toMatch(/text-champagne-900">41</);
    expect(html).toMatch(/text-espresso-900">42</);
    expect(html).toMatch(/text-clay-700">43</);
    expect(html).toMatch(/text-champagne-900">44</);
    expect(html).toMatch(/text-forest-700">45</);
  });

  it("lays the tiles out as the design does: one box with hairlines between them", () => {
    const html = overview();

    expect(html).toContain("repeat(auto-fit,minmax(230px,1fr))");
    expect(html).toContain("overflow-hidden rounded-[4px] border border-espresso-900/12");
  });

  it("draws the hairlines as the tiles' own borders, so that an empty place in a wrapped row stays empty", () => {
    const html = overview();

    expect(html).toContain("-mb-px -mr-px grid");
    expect(html.match(/border-b border-r border-espresso-900\/12 bg-ivory/g)).toHaveLength(5);
    expect(html, "no block of the line's colour behind the tiles").not.toContain("bg-espresso-900/12");
  });

  it("lights each tile when the pointer is on it", () => {
    const html = overview();

    for (const href of ["/admin/appointments?status=REQUESTED", "/admin/orders?status=PLACED", "/admin/materials?tab=low-stock", "/admin/invoices", "/admin/calendar?view=day"]) {
      const tag = html.match(new RegExp(`<a [^>]*href="${href.replace(/[?.]/g, "\\$&")}"[^>]*>`))?.[0] ?? "";
      expect(tag, href).toContain("hover:bg-sand-50");
    }
  });

  it("shows a zero as a zero", () => {
    const html = overview({ summary: aSummary({ ordersAwaitingConfirmation: 0 }) });

    expect(html).toMatch(/text-espresso-900">0</);
  });
});

describe("AdminOverview today's appointments", () => {
  it("has the design's heading, as well as the tile of the same name", () => {
    expect(overview().match(/>Today&#x27;s appointments<\/div>/g)).toHaveLength(2);
  });

  it("lists each appointment: the customer, the service and where, the time and the status", () => {
    const html = overview();

    expect(html).toContain(">Imali Gunasekara<");
    expect(html).toContain(">Lip Blushing · Room 1<");
    expect(html).toContain(">14.00<");
    expect(html).toContain(">Ruwani Alwis<");
    expect(html).toContain(">Hydra Facial · Room 2<");
    expect(html).toContain(">15.30<");
    expect(html.match(/>Confirmed</g)).toHaveLength(2);
    expect(html.match(/h-\[22px\]/g), "the design's small chip, 22px high").toHaveLength(2);
  });

  it("draws the status as the design's chip, green for Confirmed", () => {
    expect(overview()).toMatch(/border-forest-500\/40[^>]*text-forest-700[^>]*>Confirmed</);
  });

  it("opens the appointment from its row", () => {
    const html = overview();

    expect(html).toMatch(/<a [^>]*href="\/admin\/appointments\/17"[^>]*>/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/appointments\/18"[^>]*>/);
  });

  it("keeps the order it is given", () => {
    const html = overview();

    expect(html.indexOf("Imali Gunasekara")).toBeLessThan(html.indexOf("Ruwani Alwis"));
  });

  it("says so when nothing is booked for today", () => {
    expect(overview({ today: [] })).toContain("Nothing is booked for today.");
    expect(overview()).not.toContain("Nothing is booked for today.");
  });

  it("says so when it could not be loaded, and still shows everything else", () => {
    const html = overview({ today: null });

    expect(html).toContain("We could not load today&#x27;s appointments.");
    expect(html).toContain(">Needs your attention<");
    expect(html).toContain(">Alpha arbutin powder<");
  });

  it("prints a name as text, never as markup", () => {
    const html = overview({ today: [{ ...ROWS[0], who: "<b>Bold</b>" }] });

    expect(html).not.toContain("<b>Bold");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt;");
  });
});

describe("AdminOverview low stock", () => {
  it("has the design's heading", () => {
    expect(overview()).toContain(">Low stock — raw materials</div>");
  });

  it("lists each material with what is left and the minimum, in clay", () => {
    const html = overview();

    expect(html).toContain(">Alpha arbutin powder<");
    expect(html).toMatch(/text-clay-700[^>]*>120 g left · min 200 g</);
    expect(html).toContain(">Amber dropper bottles<");
    expect(html).toMatch(/text-clay-700[^>]*>40 units left · min 100 units</);
  });

  it("says so when nothing is running low", () => {
    expect(overview({ lowStock: [] })).toContain("Nothing is running low.");
    expect(overview()).not.toContain("Nothing is running low.");
  });

  it("says so when it could not be loaded, and still shows everything else", () => {
    const html = overview({ lowStock: null });

    expect(html).toContain("We could not load the low stock list.");
    expect(html).toContain(">Imali Gunasekara<");
  });

  it("prints a material's name as text, never as markup", () => {
    const html = overview({ lowStock: [aMaterial({ name: "<script>alert(1)</script>" })] });

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("AdminOverview and the design's rules", () => {
  it("shows no profit, cost, sales or revenue figure (rule R6)", () => {
    const html = overview().toLowerCase();

    for (const word of ["profit", "revenue", "margin", "sales"]) expect(html, word).not.toContain(word);
  });
});
