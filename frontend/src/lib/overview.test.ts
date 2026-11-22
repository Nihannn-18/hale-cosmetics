import { describe, expect, it } from "vitest";

import { aMaterial } from "@/lib/inventory-fixtures";
import { aSummary } from "@/lib/overview-fixtures";
import { askedFor, attentionTiles, lowStockLine, todayHeading, todayRows } from "@/lib/overview";
import type { CalendarEntry } from "@/lib/calendar";

// The five tiles of the Overview (Admin-v2-Core), in the board's order, each with its number from the API, its note and where it goes.
describe("attentionTiles", () => {
  it("are the board's five, in its order", () => {
    expect(attentionTiles(aSummary()).map((tile) => tile.label)).toEqual([
      "Awaiting confirmation",
      "Today",
      "New orders",
      "Unpaid invoices",
      "Raw materials low",
    ]);
  });

  it("show the API's numbers", () => {
    const tiles = attentionTiles(aSummary({ appointmentsAwaitingConfirmation: 7, ordersAwaitingConfirmation: 5, lowStockMaterials: 9, todaysConfirmedAppointments: 3, unpaidInvoices: { count: 11, amountOutstanding: "100.00" } }));

    expect(tiles.map((tile) => tile.count)).toEqual([7, 3, 5, 11, 9]);
  });

  it("say what they count", () => {
    const notes = attentionTiles(aSummary()).map((tile) => tile.note);

    expect(notes[0]).toBe("Appointment requests");
    expect(notes[1]).toBe("Confirmed for today");
    expect(notes[2]).toBe("Placed, not yet confirmed");
    expect(notes[4]).toBe("Raw materials at or below minimum");
  });

  it("give Today the board's unit, in the singular for one", () => {
    expect(attentionTiles(aSummary({ todaysConfirmedAppointments: 3 }))[1].unit).toBe("appointments");
    expect(attentionTiles(aSummary({ todaysConfirmedAppointments: 1 }))[1].unit).toBe("appointment");
    expect(attentionTiles(aSummary())[0].unit).toBeUndefined();
  });

  it("say how much the unpaid invoices owe, as the API gave it", () => {
    expect(attentionTiles(aSummary())[3].note).toBe("Rs. 24,400 outstanding");
    expect(attentionTiles(aSummary({ unpaidInvoices: { count: 1, amountOutstanding: "1750.50" } }))[3].note).toBe("Rs. 1,750.50 outstanding");
    expect(attentionTiles(aSummary({ unpaidInvoices: { count: 0, amountOutstanding: "0.00" } }))[3].note).toBe("Rs. 0 outstanding");
  });

  it("go to the page that has what they count, already filtered where the page can be", () => {
    const hrefs = attentionTiles(aSummary()).map((tile) => tile.href);

    expect(hrefs).toEqual([
      "/admin/appointments?status=REQUESTED",
      "/admin/calendar?view=day",
      "/admin/orders?status=PLACED",
      "/admin/invoices",
      "/admin/materials?tab=low-stock",
    ]);
  });

  it("are coloured as the board colours them: amber, ink, ink, amber, clay", () => {
    expect(attentionTiles(aSummary()).map((tile) => tile.tone)).toEqual(["amber", "plain", "plain", "amber", "clay"]);
  });

  it("show a zero as a zero", () => {
    const tiles = attentionTiles(
      aSummary({ appointmentsAwaitingConfirmation: 0, ordersAwaitingConfirmation: 0, lowStockMaterials: 0, todaysConfirmedAppointments: 0, unpaidInvoices: { count: 0, amountOutstanding: "0.00" } }),
    );

    expect(tiles.map((tile) => tile.count)).toEqual([0, 0, 0, 0, 0]);
  });
});

describe("todayHeading and askedFor", () => {
  it("heads today's card with the day, as the board does", () => {
    expect(todayHeading("2026-12-08")).toBe("Today — Tue 8 Dec");
    expect(todayHeading("2026-11-01")).toBe("Today — Sun 1 Nov");
  });

  it("shows when a request asked for, on Colombo's clock and calendar", () => {
    expect(askedFor("2026-12-08T05:00:00Z")).toBe("Tue 8 Dec, 10.30");
    // 19.00 UTC is 00.30 the next day in Colombo
    expect(askedFor("2026-12-08T19:00:00Z")).toBe("Wed 9 Dec, 0.30");
  });
});

const entry = (overrides: Partial<CalendarEntry> = {}): CalendarEntry => ({
  id: 17,
  refNo: "BKG-000017",
  type: "TREATMENT",
  title: "Lip Blushing · Imali Gunasekara",
  start: "2026-11-19T08:30:00Z",
  end: "2026-11-19T10:00:00Z",
  resourceId: 2,
  status: "CONFIRMED",
  ...overrides,
});

const resources = [
  { id: 1, name: "Practitioner — Ayesha", type: "STAFF" as const },
  { id: 2, name: "Room 1", type: "ROOM" as const },
];

// Today's appointments as the design lists them: the customer, the service and where, the time and the status.
describe("todayRows", () => {
  it("put the customer first and the service under it, with the room", () => {
    expect(todayRows([entry()], resources)).toEqual([{ id: 17, who: "Imali Gunasekara", what: "Lip Blushing · Room 1", time: "14.00", status: "CONFIRMED" }]);
  });

  it("give the time as Colombo's clock, in the design's form", () => {
    expect(todayRows([entry({ start: "2026-11-19T04:00:00Z" })], resources)[0].time).toBe("9.30");
    expect(todayRows([entry({ start: "2026-11-19T10:00:00Z" })], resources)[0].time).toBe("15.30");
  });

  it("leave the room out when it is not known rather than make one up", () => {
    expect(todayRows([entry({ resourceId: 99 })], resources)[0].what).toBe("Lip Blushing");
    expect(todayRows([entry()], [])[0].what).toBe("Lip Blushing");
  });

  it("keep the order the API sent", () => {
    const rows = todayRows([entry({ id: 1, title: "A · First" }), entry({ id: 2, title: "B · Second" })], resources);

    expect(rows.map((row) => row.who)).toEqual(["First", "Second"]);
  });

  it("keep a title with no service whole", () => {
    expect(todayRows([entry({ title: "Nethmi" })], resources)[0]).toMatchObject({ who: "Nethmi", what: "Room 1" });
  });

  it("are none when there are no entries", () => {
    expect(todayRows([], resources)).toEqual([]);
  });
});

// A low-stock row: how much is left and the minimum, in the material's own unit.
describe("lowStockLine", () => {
  it("says what is left and the minimum, as the design does", () => {
    expect(lowStockLine(aMaterial({ currentStock: "120.000", lowStockThreshold: "200.000", unit: "g" }))).toBe("120 g left · min 200 g");
  });

  it("keeps the decimals that matter and groups thousands", () => {
    expect(lowStockLine(aMaterial({ currentStock: "1.500", lowStockThreshold: "2.000", unit: "l" }))).toBe("1.5 l left · min 2 l");
    expect(lowStockLine(aMaterial({ currentStock: "1250.000", lowStockThreshold: "5000.000", unit: "ml" }))).toBe("1,250 ml left · min 5,000 ml");
  });

  it("says 0 for what has run out", () => {
    expect(lowStockLine(aMaterial({ currentStock: "0.000", lowStockThreshold: "10.000", unit: "units" }))).toBe("0 units left · min 10 units");
  });
});
