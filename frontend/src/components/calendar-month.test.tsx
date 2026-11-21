import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CalendarMonth } from "@/components/calendar-month";
import type { CalendarEntry } from "@/lib/calendar";
import { viewDays } from "@/lib/calendar";

const TODAY = "2026-11-18";
const DAYS = viewDays("month", TODAY);

const entry = (overrides: Partial<CalendarEntry> = {}): CalendarEntry => ({
  id: 17,
  refNo: "BKG-000045",
  type: "TREATMENT",
  title: "Hydra Facial · Nethmi Perera",
  start: "2026-11-20T05:30:00Z",
  end: "2026-11-20T06:30:00Z",
  resourceId: 1,
  status: "CONFIRMED",
  ...overrides,
});

const month = (entries: CalendarEntry[] = []) => renderToStaticMarkup(<CalendarMonth days={DAYS} month="2026-11" entries={entries} today={TODAY} />);

function cell(html: string, date: string): string {
  const start = html.indexOf(`data-day="${date}"`);
  if (start === -1) return "";
  const next = html.indexOf('data-day="', start + 10);
  return html.slice(start, next === -1 ? undefined : next);
}

// The month is not drawn in the design (it only has the week): it is the same blocks in a grid of days, each day opening its
// own day view.
describe("CalendarMonth", () => {
  // WCAG 2.1.1: an area that scrolls must be reachable from the keyboard.
  it("lets a keyboard reach the part that scrolls sideways on a narrow screen, and names it", () => {
    expect(month()).toMatch(/<div tabindex="0" role="region" aria-label="Month calendar[^"]*" class="overflow-x-auto/);
  });

  it("has the weekday headings, Monday first, and a cell for every day of the weeks shown", () => {
    const html = month();

    for (const name of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) expect(html, name).toContain(`>${name}</div>`);
    const headings = [...html.matchAll(/uppercase[^>]*>(Mon|Tue|Wed|Thu|Fri|Sat|Sun)<\/div>/g)].map((match) => match[1]);
    expect(headings).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect(html.match(/data-day="/g)).toHaveLength(42);
  });

  it("numbers each day and opens that day's view from its number", () => {
    const html = month();

    expect(cell(html, "2026-11-20")).toContain('href="/admin/calendar?view=day&amp;date=2026-11-20"');
    expect(cell(html, "2026-11-20")).toContain(">20<");
  });

  it("fades the days that belong to the month before or after, and marks today", () => {
    const html = month();

    expect(cell(html, "2026-10-28")).toContain("text-espresso-900/35");
    expect(cell(html, "2026-11-20")).not.toContain("text-espresso-900/35");
    expect(html.match(/aria-current="date"/g)).toHaveLength(1);
    expect(cell(html, "2026-11-18")).toContain('aria-current="date"');
  });

  it("lists an appointment under its day with its time and who, and opens it", () => {
    const block = cell(month([entry()]), "2026-11-20");

    expect(block).toContain("11.00");
    expect(block).toContain("Nethmi Perera");
    expect(block).toContain('href="/admin/appointments/17"');
    expect(block).toContain("text-forest-700");
  });

  it("uses the day in Colombo, not in UTC", () => {
    const html = month([entry({ start: "2026-11-20T19:00:00Z", end: "2026-11-20T19:30:00Z" })]);

    expect(cell(html, "2026-11-21")).toContain("Nethmi Perera");
    expect(cell(html, "2026-11-20")).not.toContain("Nethmi Perera");
  });

  it("shows three appointments of a day and says how many more, linking to that day", () => {
    const five = [1, 2, 3, 4, 5].map((n) => entry({ id: n, title: `Facials · Person ${n}`, start: `2026-11-20T0${n}:30:00Z`, end: `2026-11-20T0${n}:45:00Z` }));
    const block = cell(month(five), "2026-11-20");

    expect(block).toContain("Person 1");
    expect(block).toContain("Person 3");
    expect(block).not.toContain("Person 4");
    expect(block).toContain("+2 more");
    expect(block).toMatch(/href="\/admin\/calendar\?view=day&amp;date=2026-11-20"[^>]*>\+2 more/);
  });

  it("does not say there are more when three or fewer fit", () => {
    const three = [1, 2, 3].map((n) => entry({ id: n, title: `Facials · Person ${n}`, start: `2026-11-20T0${n}:30:00Z`, end: `2026-11-20T0${n}:45:00Z` }));

    expect(month(three)).not.toContain("more");
  });

  it("says so when nothing is booked in the month", () => {
    expect(month()).toContain("No confirmed appointments in these days.");
    expect(month([entry()])).not.toContain("No confirmed appointments");
  });
});
