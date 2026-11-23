import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CalendarLegend, CalendarToolbar } from "@/components/calendar-toolbar";
import type { CalendarView } from "@/lib/calendar";

const TODAY = "2026-11-18";
const toolbar = (view: CalendarView = "week", date = TODAY) => renderToStaticMarkup(<CalendarToolbar view={view} date={date} today={TODAY} />);

// The calendar's top line (Admin-v2-Calendar): Previous and Next as round buttons, Today, the range, and the three view pills at the right.
describe("CalendarToolbar", () => {
  it("has the board's three view pills as links, in the one filter pill, and marks the chosen one", () => {
    const html = toolbar("day");

    for (const label of ["Week", "Day", "Month"]) expect(html, label).toMatch(new RegExp(`<a [^>]*class="press inline-flex h-pill[^"]*"[^>]*>${label}</a>`));
    expect(html.match(/aria-current="true"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="true"[^>]*>Day</);
    expect(html).toContain("border-ink bg-ink font-semibold text-paper");
    expect(html).not.toContain("Week view");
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

  it("says what range is shown, at 17 px, in the board's words", () => {
    const html = toolbar("week", "2026-11-11");

    expect(html).toMatch(/<div class="text-\[17px\] font-semibold[^"]*">9 — 15 November 2026<\/div>/);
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

  it("draws Previous and Next as round 36 px buttons (44 on a touch screen) with a chevron, and names the step for a screen reader", () => {
    const html = toolbar("week");

    expect(html.match(/size-9 /g)).toHaveLength(2);
    expect(html.match(/pointer-coarse:size-11/g)).toHaveLength(2);
    expect(html).toContain("M14 6 8 12l6 6");
    expect(html).toContain("m10 6 6 6-6 6");
    expect(html).toContain('aria-label="Previous week"');
    expect(toolbar("day")).toContain('aria-label="Next day"');
    expect(toolbar("month")).toContain('aria-label="Next month"');
  });

  it("draws Today as a 36 px pill with a hairline, 44 px on a touch screen", () => {
    expect(toolbar()).toMatch(/<a [^>]*class="[^"]*h-9[^"]*border-line-1[^"]*pointer-coarse:min-h-11[^"]*"[^>]*>Today<\/a>/);
  });

  it("uses only the v2 look", () => {
    const html = toolbar();

    for (const old of ["espresso", "champagne", "ivory", "sand-", "hairline", "uppercase"]) expect(html, old).not.toContain(old);
  });
});

describe("CalendarLegend", () => {
  it("names the one colour the calendar holds, Confirmed, with its green swatch", () => {
    const html = renderToStaticMarkup(<CalendarLegend />);

    expect(html).toContain("Confirmed");
    expect(html).toContain("border-green bg-green-tint");
  });

  it("does not name Requested or Closed: a request has no time on the calendar and the shop's hours are not recorded", () => {
    const html = renderToStaticMarkup(<CalendarLegend />);

    expect(html).not.toContain("Requested");
    expect(html).not.toContain("Closed");
  });
});
