import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminOverview } from "@/components/admin-overview";
import { anAdminAppointmentRow } from "@/lib/admin-appointment-fixtures";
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
// 8 December 2026 is a Tuesday. 2026-12-08T05:00:00Z is 10.30 in Colombo.
const WAITING = [
  anAdminAppointmentRow({ id: 45, refNo: "BKG-000045", customerName: "Nihan Kuruppu", serviceName: undefined, type: "CONSULTATION", requestedStart: "2026-12-08T05:00:00Z", status: "REQUESTED" }),
  anAdminAppointmentRow({ id: 44, refNo: "BKG-000044", customerName: "Ruwani Alwis", serviceName: "Hydra Facial", requestedStart: "2026-12-09T08:30:00Z", status: "REQUESTED" }),
];

type Props = Parameters<typeof AdminOverview>[0];
const overview = (overrides: Partial<Props> = {}) =>
  renderToStaticMarkup(<AdminOverview summary={aSummary()} todayDate="2026-12-08" waiting={WAITING} today={ROWS} lowStock={LOW} {...overrides} />);

// The Overview of the dashboard (Admin-v2-Core): five tiles, the requests waiting, today's appointments and what needs attention. Every
// number is the API's own.
describe("AdminOverview tiles", () => {
  it("has the five tiles in the board's order, each a link to its page", () => {
    const html = overview();
    const hrefs = [...html.matchAll(/<a [^>]*href="(\/admin\/[^"]*)"[^>]*class="press block/g)].map((match) => match[1]);

    expect(hrefs.length === 0 ? [...html.matchAll(/<a [^>]*class="press block[^>]*href="([^"]+)"/g)].map((match) => match[1]) : hrefs).toEqual([
      "/admin/appointments?status=REQUESTED",
      "/admin/calendar?view=day",
      "/admin/orders?status=PLACED",
      "/admin/invoices",
      "/admin/materials?tab=low-stock",
    ]);
  });

  it("shows each tile's label, number and note, and the unit the board gives Today", () => {
    const html = overview();

    for (const label of ["Awaiting confirmation", "Today", "New orders", "Unpaid invoices", "Raw materials low"]) expect(html, label).toContain(`>${label}</div>`);
    expect(html).toContain(">appointments<");
    expect(html).toContain(">Appointment requests<");
    expect(html).toContain(">Confirmed for today<");
    expect(html).toContain(">Placed, not yet confirmed<");
    expect(html).toContain(">Rs. 24,400 outstanding<");
    expect(html).toContain(">Raw materials at or below minimum<");
  });

  it("says appointment, not appointments, for one", () => {
    expect(overview({ summary: aSummary({ todaysConfirmedAppointments: 1 }) })).toContain(">appointment<");
  });

  it("shows the numbers the API gave", () => {
    const html = overview({ summary: aSummary({ appointmentsAwaitingConfirmation: 7, ordersAwaitingConfirmation: 5, lowStockMaterials: 9, todaysConfirmedAppointments: 3, unpaidInvoices: { count: 11, amountOutstanding: "100.00" } }) });

    for (const count of [7, 5, 9, 11, 3]) expect(html, String(count)).toMatch(new RegExp(`<span class="[^"]*text-\\[32px\\][^"]*">${count}</span>`));
  });

  it("colours the numbers as the board does: amber for what waits on the owner, clay for what is low, ink for the rest", () => {
    const html = overview({ summary: aSummary({ appointmentsAwaitingConfirmation: 41, todaysConfirmedAppointments: 42, ordersAwaitingConfirmation: 43, unpaidInvoices: { count: 44, amountOutstanding: "1.00" }, lowStockMaterials: 45 }) });

    expect(html).toMatch(/text-amber">41</);
    expect(html).toMatch(/text-ink">42</);
    expect(html).toMatch(/text-ink">43</);
    expect(html).toMatch(/text-amber">44</);
    expect(html).toMatch(/text-clay">45</);
  });

  it("lays the tiles out as five across, three below 1240 px of the page and two below 560", () => {
    const html = overview();

    expect(html).toContain("grid-cols-5");
    expect(html).toContain("@max-[1240px]/page:grid-cols-3");
    expect(html).toContain("@max-[560px]/page:grid-cols-2");
  });

  it("draws each tile as a bordered card that darkens its edge when the pointer is on it", () => {
    const html = overview();

    expect(html.match(/rounded-card border border-line-1 bg-paper px-\[18px\] py-4/g)).toHaveLength(5);
    expect(html.match(/hover:border-ink/g)?.length).toBeGreaterThanOrEqual(5);
  });

  it("shows a zero as a zero", () => {
    expect(overview({ summary: aSummary({ ordersAwaitingConfirmation: 0 }) })).toMatch(/text-ink">0</);
  });

  it("has no h1 of its own: the dashboard's top bar title is the page's one", () => {
    expect(overview()).not.toContain("<h1");
  });
});

describe("AdminOverview awaiting confirmation", () => {
  it("has the board's heading and a way to every appointment", () => {
    const html = overview();

    expect(html).toMatch(/<h2[^>]*>Awaiting confirmation<\/h2>/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/appointments"[^>]*>All appointments<\/a>/);
  });

  it("lists each request: reference, customer, service, what was asked for, and the Requested chip", () => {
    const html = overview();

    expect(html).toMatch(/<a [^>]*href="\/admin\/appointments\/45"[^>]*>BKG-000045<\/a>/);
    expect(html).toContain(">Nihan Kuruppu<");
    expect(html).toContain(">Consultation<");
    expect(html).toContain(">Tue 8 Dec, 10.30<");
    expect(html).toContain(">Hydra Facial<");
    expect(html).toContain(">Wed 9 Dec, 14.00<");
    expect(html.match(/>Requested</g)).toHaveLength(2);
  });

  it("makes the table as dense as the board's from 900 px of the page, so that five columns fit the card, and leaves the stacked rows alone below it", () => {
    const html = overview();

    expect(html).toContain("text-[14px]!");
    expect(html.match(/@min-\[900px\]\/page:px-3\.5!/g)).toHaveLength(15);
    expect(html.match(/@min-\[900px\]\/page:first:pl-3\.5! @min-\[900px\]\/page:last:pr-3\.5!/g)).toHaveLength(15);
    // the headings keep their own 13 px
    expect(html).toMatch(/<th scope="col" class="[^"]*text-\[13px\][^"]*">Reference/);
  });

  it("has the table's five columns", () => {
    const html = overview();

    for (const heading of ["Reference", "Customer", "Service", "Asked for", "Status"]) expect(html, heading).toContain(`>${heading}</th>`);
  });

  it("lists at most five, because the rest are behind All appointments", () => {
    const many = Array.from({ length: 8 }, (_, index) => anAdminAppointmentRow({ id: 100 + index, refNo: `BKG-0001${index}` }));

    expect(overview({ waiting: many }).match(/BKG-0001\d/g)).toHaveLength(5);
  });

  it("says so when nothing is waiting, and when it could not be loaded, and still shows the rest", () => {
    expect(overview({ waiting: [] })).toContain("No requests are waiting for you.");
    const failed = overview({ waiting: null });

    expect(failed).toContain("We could not load the requests.");
    expect(failed).toContain("Imali Gunasekara");
    expect(failed).not.toContain("<table");
  });

  it("prints a name as text, never as markup", () => {
    const html = overview({ waiting: [anAdminAppointmentRow({ customerName: "<b>Bold</b>" })] });

    expect(html).not.toContain("<b>Bold");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt;");
  });
});

describe("AdminOverview today's appointments", () => {
  it("has the board's heading with the day, and a card of its own", () => {
    expect(overview()).toMatch(/<h2[^>]*>Today — Tue 8 Dec<\/h2>/);
  });

  it("lists each appointment: the time in the mono face, the customer and what, and the status", () => {
    const html = overview();

    expect(html).toMatch(/font-ref[^"]*">14\.00</);
    expect(html).toContain("Imali Gunasekara");
    expect(html).toContain("Lip Blushing · Room 1");
    expect(html).toMatch(/font-ref[^"]*">15\.30</);
    expect(html).toContain("Ruwani Alwis");
    expect(html).toContain("Hydra Facial · Room 2");
    expect(html.match(/>Confirmed</g)).toHaveLength(2);
  });

  it("opens the appointment from its row", () => {
    const html = overview();

    expect(html).toMatch(/<a [^>]*href="\/admin\/appointments\/17"[^>]*>/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/appointments\/18"[^>]*>/);
  });

  it("keeps the order it is given", () => {
    const html = overview();

    expect(html.indexOf("Lip Blushing · Room 1")).toBeLessThan(html.indexOf("Hydra Facial · Room 2"));
  });

  it("says so, in the board's words, when nothing is booked for today", () => {
    expect(overview({ today: [] })).toContain("Nothing booked today.");
    expect(overview()).not.toContain("Nothing booked today.");
  });

  it("says so when it could not be loaded, and still shows everything else", () => {
    const html = overview({ today: null });

    expect(html).toContain("We could not load today&#x27;s appointments.");
    expect(html).toContain(">Alpha arbutin powder is");
    expect(html).toContain(">BKG-000045<");
  });

  it("prints a name as text, never as markup", () => {
    const html = overview({ today: [{ ...ROWS[0], who: "<b>Bold</b>" }] });

    expect(html).not.toContain("<b>Bold");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt;");
  });
});

describe("AdminOverview needs attention", () => {
  it("has the board's heading", () => {
    expect(overview()).toMatch(/<h2[^>]*>Needs attention<\/h2>/);
  });

  it("lists each material that is at or below its minimum with a clay dot, what is left and the minimum", () => {
    const html = overview();

    expect(html.match(/size-2 flex-none rounded-pill bg-clay/g)).toHaveLength(2);
    expect(html).toContain("Alpha arbutin powder is at or below its minimum: 120 g left · min 200 g.");
    expect(html).toContain("Amber dropper bottles is at or below its minimum: 40 units left · min 100 units.");
  });

  it("says so when nothing needs attention, and when it could not be loaded, and still shows the rest", () => {
    expect(overview({ lowStock: [] })).toContain("Nothing needs your attention.");
    const failed = overview({ lowStock: null });

    expect(failed).toContain("We could not load the low stock list.");
    expect(failed).toContain("Imali Gunasekara");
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

  it("uses only the v2 look: no first-round token, font or capitals", () => {
    const html = overview();

    for (const old of ["espresso", "champagne", "ivory", "sand-", "font-display", "uppercase", "forest-"]) expect(html, old).not.toContain(old);
  });

  it("stacks its columns below 900 px of the page", () => {
    expect(overview()).toContain("@max-[900px]/page:grid-cols-1");
  });
});
