import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CalendarToolbar } from "@/components/calendar-toolbar";
import type { CalendarView } from "@/lib/calendar";

const TODAY = "2026-11-18";
const toolbar = (view: CalendarView = "week", date = TODAY) => renderToStaticMarkup(<CalendarToolbar view={view} date={date} today={TODAY} />);

// The calendar's top line in the design: the three view pills (the chosen one dark) and, on the right, what range is shown and
// that only confirmed appointments are. Moving between ranges is not drawn there; Previous, Today and Next are the least that
// makes a diary usable.
describe("CalendarToolbar", () => {
  it("has the design's three view pills as links, and marks the chosen one", () => {
    const html = toolbar("day");

    for (const label of ["Week view", "Day view", "Month view"]) expect(html, label).toContain(`>${label}</a>`);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="page"[^>]*>Day view</);
    expect(html).toMatch(/bg-espresso-900 [^>]*>Day view</);
  });

  it("keeps the day you are on when the view changes, and leaves today out of the address", () => {
    const today = toolbar("week", TODAY);
    const other = toolbar("week", "2026-12-03");

    expect(today).toContain('href="/admin/calendar?view=month"');
    expect(today).toContain('href="/admin/calendar?view=day"');
    expect(today).toContain('href="/admin/calendar"');
    expect(other).toContain('href="/admin/calendar?view=month&amp;date=2026-12-03"');
    expect(other).toContain('href="/admin/calendar?date=2026-12-03"');
  });

  it("says what range is shown, in the design's words, and that only confirmed appointments are", () => {
    const html = toolbar("week", "2026-11-11");

    expect(html).toContain("9 — 15 November 2026");
    expect(html).toContain("confirmed only");
  });

  it("says the range of each view", () => {
    expect(toolbar("day")).toContain("Wednesday 18 November 2026");
    expect(toolbar("month")).toContain("November 2026");
  });

  it("goes back and forward by the view's own step, and home to today", () => {
    const week = toolbar("week");
    const day = toolbar("day");
    const month = toolbar("month");

    expect(week).toContain('href="/admin/calendar?date=2026-11-11"');
    expect(week).toContain('href="/admin/calendar?date=2026-11-25"');
    expect(day).toContain('href="/admin/calendar?view=day&amp;date=2026-11-17"');
    expect(day).toContain('href="/admin/calendar?view=day&amp;date=2026-11-19"');
    expect(month).toContain('href="/admin/calendar?view=month&amp;date=2026-10-01"');
    expect(month).toContain('href="/admin/calendar?view=month&amp;date=2026-12-01"');
    expect(week).toContain(">Today</a>");
    expect(day).toMatch(/href="\/admin\/calendar\?view=day"[^>]*>Today</);
  });

  it("names the step for a screen reader", () => {
    expect(toolbar("week")).toContain('aria-label="Previous week"');
    expect(toolbar("day")).toContain('aria-label="Next day"');
    expect(toolbar("month")).toContain('aria-label="Next month"');
  });
});
