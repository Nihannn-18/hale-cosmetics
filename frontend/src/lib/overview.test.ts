import { describe, expect, it } from "vitest";

import { askedFor, todayHeading, todayRows } from "@/lib/overview";
import type { CalendarEntry } from "@/lib/calendar";

// The five tiles of the Overview (Admin-v2-Core), in the board's order, each with its number from the API, its note and where it goes.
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
