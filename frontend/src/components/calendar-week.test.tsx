import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CalendarWeek } from "@/components/calendar-week";
import type { CalendarEntry } from "@/lib/calendar";
import { viewDays } from "@/lib/calendar";

const TODAY = "2026-11-18";
const WEEK = viewDays("week", TODAY);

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

const week = (entries: CalendarEntry[] = [], days: string[] = WEEK) => renderToStaticMarkup(<CalendarWeek days={days} entries={entries} today={TODAY} />);

// The text of one cell of the grid: from its opening tag to the next cell's.
function cell(html: string, date: string, hour: number): string {
  const start = html.indexOf(`data-day="${date}" data-hour="${hour}"`);
  if (start === -1) return "";
  const next = html.indexOf('data-day="', start + 10);
  return html.slice(start, next === -1 ? undefined : next);
}

// The Calendar design's week: a column for each day with its name and number, a row for each hour from 9.00, and an appointment
// as a green block in the cell of the hour it starts, showing who and what.
describe("CalendarWeek, the grid", () => {
  it("has a column for each day of the week with its name and number, Monday first", () => {
    const html = week();

    for (const [name, number] of [["Mon", "16"], ["Tue", "17"], ["Wed", "18"], ["Thu", "19"], ["Fri", "20"], ["Sat", "21"], ["Sun", "22"]]) {
      expect(html, name).toContain(`>${name}</div>`);
      expect(html, number).toContain(`>${number}</div>`);
    }
    expect(html.indexOf(">Mon<")).toBeLessThan(html.indexOf(">Sun<"));
  });

  it("has a row for each hour from 9.00 to 17.00, as the design does", () => {
    const html = week();

    for (const hour of [9, 10, 11, 12, 13, 14, 15, 16, 17]) expect(html, `${hour}`).toContain(`>${hour}.00</div>`);
    expect(html).not.toContain(">8.00<");
    expect(html).not.toContain(">18.00<");
  });

  it("marks today's column", () => {
    const html = week();

    expect(html.match(/aria-current="date"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="date"[^>]*>[\s\S]*?Wed/);
  });

  it("colours today's number gold and no other day's", () => {
    const html = week();

    expect(html.match(/text-champagne-900/g)).toHaveLength(1);
    expect(html).toMatch(/text-champagne-900[^>]*>18</);
  });

  it("has a cell for each day and hour", () => {
    expect(week().match(/data-day="/g)).toHaveLength(7 * 9);
  });

  it("is a day when it is given one day, with one column", () => {
    const html = week([], ["2026-11-18"]);

    expect(html.match(/data-day="/g)).toHaveLength(9);
    expect(html).toContain(">Wed</div>");
    expect(html).not.toContain(">Thu<");
  });

  // WCAG 2.1.1: an area that scrolls must be reachable from the keyboard, or a keyboard user cannot see the days that are off screen.
  it("lets a keyboard reach the part that scrolls, and names it", () => {
    expect(week()).toMatch(/<div tabindex="0" role="region" aria-label="Calendar[^"]*" class="overflow-x-auto/);
  });

  it("scrolls sideways on a narrow screen instead of squeezing the days, with room for seven of them", () => {
    expect(week()).toContain("overflow-x-auto");
    expect(week()).toContain("min-w-[720px]");
    expect(week()).not.toContain("min-w-[360px]");
  });

  it("does not make a single day as wide as a week", () => {
    const html = week([], ["2026-11-18"]);

    expect(html).toContain("min-w-[360px]");
    expect(html).not.toContain("min-w-[720px]");
  });
});

describe("CalendarWeek, the appointments", () => {
  it("puts an appointment in the cell of the day and hour it starts, in Colombo time", () => {
    const html = week([entry()]);

    expect(cell(html, "2026-11-20", 11)).toContain("Nethmi Perera");
    expect(cell(html, "2026-11-20", 10)).not.toContain("Nethmi Perera");
    expect(cell(html, "2026-11-19", 11)).not.toContain("Nethmi Perera");
  });

  it("shows who and what, as the design's block does, and when", () => {
    const block = cell(week([entry()]), "2026-11-20", 11);

    expect(block).toContain("Nethmi Perera");
    expect(block).toContain("Hydra Facial");
    expect(block).toContain("11.00 to 12.00");
  });

  it("is green, as the design draws a confirmed appointment", () => {
    const block = cell(week([entry()]), "2026-11-20", 11);

    expect(block).toContain("border-forest-500/40");
    expect(block).toContain("bg-forest-500/8");
    expect(block).toContain("text-forest-700");
  });

  it("opens the appointment from its block", () => {
    expect(cell(week([entry({ id: 17 })]), "2026-11-20", 11)).toContain('href="/admin/appointments/17"');
  });

  it("keeps two appointments of one hour in one cell, earliest first", () => {
    const html = week([
      entry({ id: 2, title: "Facials · Second Person", start: "2026-11-20T05:45:00Z", end: "2026-11-20T06:15:00Z" }),
      entry({ id: 1, title: "Facials · First Person", start: "2026-11-20T05:30:00Z", end: "2026-11-20T06:00:00Z" }),
    ]);
    const block = cell(html, "2026-11-20", 11);

    expect(block.indexOf("First Person")).toBeGreaterThan(-1);
    expect(block.indexOf("First Person")).toBeLessThan(block.indexOf("Second Person"));
  });

  it("copes with a title that has no service in it, and draws no empty line for it", () => {
    const block = cell(week([entry({ title: "Nethmi Perera" })]), "2026-11-20", 11);

    expect(block).toContain("Nethmi Perera");
    expect(block).not.toContain('50"></div>');
  });

  it("adds a row for an appointment that starts before 9.00 or after 17.00, so none is left off", () => {
    const early = week([entry({ start: "2026-11-20T02:30:00Z", end: "2026-11-20T03:00:00Z" })]);
    const late = week([entry({ start: "2026-11-20T13:00:00Z", end: "2026-11-20T13:30:00Z" })]);

    expect(early).toContain(">8.00</div>");
    expect(cell(early, "2026-11-20", 8)).toContain("Nethmi Perera");
    expect(late).toContain(">18.00</div>");
    expect(cell(late, "2026-11-20", 18)).toContain("Nethmi Perera");
  });

  it("says so when nothing is booked in the days shown, and not when something is", () => {
    expect(week()).toContain("No confirmed appointments in these days.");
    expect(week([entry()])).not.toContain("No confirmed appointments");
  });

  it("does not draw an appointment that falls outside the days shown", () => {
    const html = week([entry({ start: "2026-12-20T05:30:00Z", end: "2026-12-20T06:30:00Z" })]);

    expect(html).not.toContain("Nethmi Perera");
    expect(html).toContain("No confirmed appointments in these days.");
    expect(html).not.toContain(">8.00<");
  });
});
