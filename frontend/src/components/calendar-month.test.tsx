import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CalendarMonth } from "@/components/calendar-month";
import { CalendarSkeleton } from "@/components/calendar-skeleton";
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

// The month view (Admin-v2-Calendar): whole weeks, each day a cell with its number, its first two appointments as green chips and "+N more".
describe("CalendarMonth", () => {
  it("has the seven day names, Monday first, in sentence case and grey", () => {
    const html = month();

    expect(html.indexOf(">Mon<")).toBeLessThan(html.indexOf(">Sun<"));
    expect(html).toMatch(/text-\[12px\] font-semibold text-ink-3 first:border-l-0">Mon</);
    expect(html).not.toContain("uppercase");
  });

  it("has a cell for each day of whole weeks, with the day's number as a link to that day", () => {
    const html = month();

    expect(html.match(/data-day="/g)).toHaveLength(DAYS.length);
    expect(cell(html, "2026-11-20")).toMatch(/<a [^>]*href="\/admin\/calendar\?view=day&amp;date=2026-11-20"[^>]*>20<\/a>/);
  });

  it("names each day for a screen reader, with how many appointments it holds", () => {
    const html = month([entry(), entry({ id: 18, refNo: "BKG-000046" })]);

    expect(cell(html, "2026-11-20")).toContain('aria-label="Friday 20 November 2026, 2 appointments"');
    expect(cell(html, "2026-11-19")).toContain('aria-label="Thursday 19 November 2026, nothing booked"');
    expect(cell(month([entry()]), "2026-11-20")).toContain("1 appointment\"");
  });

  it("shows an appointment as a green chip with its time and its service, opening the appointment", () => {
    const html = cell(month([entry()]), "2026-11-20");

    expect(html).toMatch(/<a [^>]*class="[^"]*bg-green-tint[^"]*text-green[^"]*"[^>]*href="\/admin\/appointments\/17"[^>]*>11\.00 Hydra Facial<\/a>/);
  });

  it("shows two chips and says how many more, linking to the day", () => {
    const many = [1, 2, 3, 4].map((id) => entry({ id, refNo: `BKG-00000${id}`, start: `2026-11-20T0${id + 3}:30:00Z`, end: `2026-11-20T0${id + 3}:50:00Z` }));
    const html = cell(month(many), "2026-11-20");

    expect(html.match(/href="\/admin\/appointments\/\d+"/g)).toHaveLength(2);
    expect(html).toMatch(/<a [^>]*href="\/admin\/calendar\?view=day&amp;date=2026-11-20"[^>]*>\+2 more<\/a>/);
    expect(cell(month([entry()]), "2026-11-20")).not.toContain("more");
  });

  it("marks today with the light ground and a bold number, and quiets the days of the months either side", () => {
    const html = month();

    expect(html.match(/aria-current="date"/g)).toHaveLength(1);
    expect(cell(html, TODAY)).toMatch(/bg-paper-3/);
    expect(cell(html, TODAY)).toContain("font-bold");
    expect(cell(html, "2026-11-01")).not.toContain("bg-paper-2");
    expect(cell(html, "2026-10-31")).toContain("bg-paper-2");
    expect(cell(html, "2026-10-31")).toContain("text-ink-3");
  });

  it("shows only that month's own appointments in the grid it is given", () => {
    const html = month([entry({ start: "2026-12-20T05:30:00Z", end: "2026-12-20T06:30:00Z" })]);

    expect(html).not.toContain("Nethmi Perera");
    expect(html).not.toContain("Hydra Facial");
  });

  it("turns a chip into a dot below 900 px of the page: the chips go and the dots, for the eye only, come", () => {
    const html = cell(month([entry(), entry({ id: 18 })]), "2026-11-20");

    expect(html).toContain("@max-[900px]/page:hidden");
    expect(html).toMatch(/aria-hidden="true" data-dots="" class="hidden flex-wrap gap-\[3px\] @max-\[900px\]\/page:flex"/);
    expect(html.match(/size-\[7px\] rounded-pill bg-green/g)).toHaveLength(2);
    expect(html).toContain("@max-[900px]/page:min-h-[72px]");
  });

  it("keeps the day's number a 44 px target on a touch screen, because the dots cannot be pressed", () => {
    expect(cell(month(), "2026-11-20")).toContain("pointer-coarse:min-h-11 pointer-coarse:min-w-11");
  });

  it("has no closed days: the shop's hours are not recorded", () => {
    expect(month()).not.toMatch(/closed/i);
  });

  it("prints a name as text, never as markup", () => {
    const html = month([entry({ title: "<b>Bold</b> · Someone" })]);

    expect(html).not.toContain("<b>Bold");
  });

  it("uses only the v2 look", () => {
    const html = month([entry()]);

    for (const old of ["espresso", "champagne", "ivory", "sand-", "hairline", "forest-", "uppercase"]) expect(html, old).not.toContain(old);
  });
});

describe("CalendarSkeleton", () => {
  it("is a card of a bar for the heads and eight for the rows, shimmering, announced as loading", () => {
    const html = renderToStaticMarkup(<CalendarSkeleton />);

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-label="Loading the calendar"');
    expect(html.match(/skeleton/g)).toHaveLength(9);
    expect(html).toContain("h-[30px]");
    expect(html.match(/h-11/g)).toHaveLength(8);
  });
});
