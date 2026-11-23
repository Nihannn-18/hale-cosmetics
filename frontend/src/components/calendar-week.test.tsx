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

// The grid and the agenda are the two halves of the markup, told apart by their markers.
function grid(html: string): string {
  const start = html.indexOf("data-time-grid");
  return html.slice(start, html.indexOf("data-agenda"));
}
function agenda(html: string): string {
  const start = html.indexOf("data-agenda");
  return html.slice(start);
}
// One day's column of the time grid: from its opening tag to the next column's.
function column(html: string, date: string): string {
  const start = html.indexOf(`data-day="${date}"`);
  if (start === -1) return "";
  const next = html.indexOf('data-day="', start + 10);
  return html.slice(start, next === -1 ? undefined : next);
}

// The calendar's week (Admin-v2-Calendar): a column for each day with its name and number, a time grid of rows 48 px an hour from 9.00 with the
// appointments drawn at their minute, and below 900 px of the page a card for each day instead.
describe("CalendarWeek, the time grid", () => {
  it("has a column for each day of the week with its name and number, Monday first", () => {
    const html = grid(week());

    for (const [name, number] of [["Mon", "16"], ["Tue", "17"], ["Wed", "18"], ["Thu", "19"], ["Fri", "20"], ["Sat", "21"], ["Sun", "22"]]) {
      expect(html, name).toContain(`>${name}</div>`);
      expect(html, number).toContain(`>${number}</div>`);
    }
    expect(html.indexOf(">Mon<")).toBeLessThan(html.indexOf(">Sun<"));
  });

  it("writes the day names in sentence case, 12 px and grey, with no tracked capitals", () => {
    const html = grid(week());

    expect(html).toMatch(/<div class="text-\[12px\] font-semibold text-ink-3">Mon<\/div>/);
    expect(html).not.toContain("uppercase");
  });

  it("marks today with the light ground and a bold number, and only today", () => {
    const html = grid(week());

    expect(html.match(/aria-current="date"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="date" class="[^"]*bg-paper-3[^"]*"/);
    expect(html).toMatch(/font-semibold">18</);
  });

  it("has a row for each hour from 9.00 to 17.00, labelled in the mono face, each 48 px high with a dashed half hour", () => {
    const html = grid(week());

    for (const hour of [9, 10, 13, 17]) expect(html, String(hour)).toContain(`>${hour}.00</span>`);
    expect(html).not.toContain(">18.00<");
    expect(html.match(/font-ref text-\[11px\] text-ink-3/g)).toHaveLength(9);
    // nine rows in the label column and nine in each of the seven day columns
    expect(html.match(/<div class="h-12 border-t border-line-soft first:border-t-0">/g)).toHaveLength(7 * 9);
    expect(html.match(/border-t border-dashed border-line-soft/g)).toHaveLength(7 * 9);
  });

  it("draws an appointment at the minute it starts and as long as it lasts: 48 px an hour from 9.00", () => {
    // 20 November, 11.00 to 12.00 in Colombo: two hours down, an hour long
    const html = column(grid(week([entry()])), "2026-11-20");

    expect(html).toMatch(/style="top:96px;height:48px;/);
  });

  it("draws a half hour at half the height, and a start at a quarter past where it is", () => {
    const html = grid(week([entry({ start: "2026-11-20T04:45:00Z", end: "2026-11-20T05:15:00Z" })])); // 10.15 to 10.45

    expect(html).toMatch(/style="top:60px;height:24px;/);
  });

  it("shows the time in the mono face, the service in bold and the customer under it, with a green edge", () => {
    const html = column(grid(week([entry()])), "2026-11-20");

    expect(html).toMatch(/font-ref text-\[10px\][^"]*text-green">11\.00–12\.00</);
    expect(html).toMatch(/text-\[12px\] font-semibold leading-4">Hydra Facial</);
    expect(html).toMatch(/text-\[11px\] leading-\[15px\] text-ink-2">Nethmi Perera</);
    expect(html).toContain("border-l-[3px] border-green bg-green-tint");
  });

  it("keeps the time and the service on one line in a block too short for three, so the service is not cut through", () => {
    const html = column(grid(week([entry({ start: "2026-11-20T04:45:00Z", end: "2026-11-20T05:15:00Z" })])), "2026-11-20"); // half an hour: 24 px

    expect(html).toContain('data-short=""');
    expect(html).toMatch(/flex-none font-ref text-\[10px\][^"]*text-green">10\.15<\/span><span class="truncate text-\[12px\] font-semibold leading-4">Hydra Facial</);
    expect(html).not.toContain("Nethmi Perera");
    expect(column(grid(week([entry()])), "2026-11-20")).not.toContain("data-short");
  });

  it("opens the appointment from its block", () => {
    expect(grid(week([entry()]))).toMatch(/<a [^>]*href="\/admin\/appointments\/17"/);
  });

  it("puts an appointment in the column of its day, in Colombo time", () => {
    const html = grid(week([entry({ start: "2026-11-20T19:00:00Z", end: "2026-11-20T20:00:00Z" })])); // 00.30 to 01.30 on the 21st in Colombo

    expect(column(html, "2026-11-21")).toContain("Nethmi Perera");
    expect(column(html, "2026-11-20")).not.toContain("Nethmi Perera");
  });

  it("shares a column between appointments that overlap in time, each half the width", () => {
    const a = entry({ id: 1, title: "Hydra Facial · Ayesha", start: "2026-11-20T05:30:00Z", end: "2026-11-20T06:30:00Z" });
    const b = entry({ id: 2, title: "Facials · Binara", start: "2026-11-20T05:45:00Z", end: "2026-11-20T06:15:00Z", resourceId: 2 });
    const html = column(grid(week([a, b])), "2026-11-20");

    expect(html).toContain("left:calc(0% + 3px);width:calc(50% - 6px)");
    expect(html).toContain("left:calc(50% + 3px);width:calc(50% - 6px)");
  });

  it("grows the grid for an appointment outside 9.00 to 18.00, so none is left off, and keeps the hours unbroken", () => {
    const html = grid(week([entry({ start: "2026-11-20T02:00:00Z", end: "2026-11-20T03:00:00Z" })])); // 07.30 to 08.30

    for (const hour of [7, 8, 9]) expect(html, String(hour)).toContain(`>${hour}.00</span>`);
    expect(html.match(/font-ref text-\[11px\] text-ink-3/g)).toHaveLength(11);
    // the 7.00 row is the first, so 07.30 is half an hour (24 px) down
    expect(html).toMatch(/style="top:24px;height:48px;/);
  });

  it("is one column and the day's number for a day view", () => {
    const html = grid(week([entry()], ["2026-11-20"]));

    expect(html).toContain("58px repeat(1, minmax(0, 1fr))");
    expect(html).toContain("Hydra Facial");
  });

  it("has no closed days: the shop's hours are not recorded", () => {
    expect(week()).not.toMatch(/closed/i);
  });

  it("is hidden below 900 px of the page, where the agenda takes its place", () => {
    const html = week();

    expect(html).toMatch(/data-time-grid="" class="[^"]*@max-\[900px\]\/page:hidden/);
    expect(html).toMatch(/data-agenda="" class="hidden @max-\[900px\]\/page:block"/);
  });
});

describe("CalendarWeek, the agenda for a narrow page", () => {
  it("has a card for each day, headed with the day's name and number", () => {
    const html = agenda(week());

    expect(html.match(/<section class="mb-3 overflow-hidden rounded-card/g)).toHaveLength(7);
    for (const heading of ["Mon 16", "Tue 17", "Wed 18", "Sun 22"]) expect(html, heading).toContain(`>${heading}</h2>`);
  });

  it("says nothing booked on a day with nothing", () => {
    expect(agenda(week([entry()]))).toContain("nothing booked");
    expect(agenda(week([entry()])).match(/nothing booked/g)).toHaveLength(6);
  });

  it("lists each appointment: a green bar, the start in the mono face, the service, the customer and the status chip", () => {
    const html = agenda(week([entry()]));

    expect(html).toMatch(/<a [^>]*href="\/admin\/appointments\/17"/);
    expect(html).toMatch(/font-ref text-\[12px\] text-ink-2">11\.00</);
    expect(html).toMatch(/text-\[14px\] font-medium">Hydra Facial</);
    expect(html).toMatch(/text-\[12px\] text-ink-3">Nethmi Perera</);
    expect(html).toMatch(/h-6[^"]*bg-green-tint[^>]*>Confirmed</);
    expect(html).toContain("w-1 flex-none self-stretch rounded-pill bg-green");
  });

  it("keeps each row a 44 px target on a touch screen, and tints today's heading", () => {
    const html = agenda(week([entry()]));

    expect(html).toContain("pointer-coarse:min-h-11");
    expect(html).toMatch(/border-b border-line-soft px-4 py-\[11px\] bg-paper-3">\s*<h2[^>]*>Wed 18/);
  });
});

describe("CalendarWeek, nothing booked", () => {
  it("says nothing is booked this week, and that a request does not appear until it has a time", () => {
    const html = week();

    expect(html).toContain("Nothing booked this week");
    expect(html).toContain("Requests that are still waiting do not appear here until you confirm a time for them.");
  });

  it("says nothing is booked on this day for a day", () => {
    expect(week([], ["2026-11-20"])).toContain("Nothing booked on this day");
  });

  it("says nothing of the sort when there is something", () => {
    expect(week([entry()])).not.toContain("Nothing booked");
  });

  it("ignores an appointment of another week", () => {
    const html = week([entry({ start: "2026-12-20T05:30:00Z", end: "2026-12-20T06:30:00Z" })]);

    expect(html).toContain("Nothing booked this week");
    expect(html).not.toContain("Nethmi Perera");
  });

  it("prints a name as text, never as markup", () => {
    const html = week([entry({ title: "Hydra Facial · <b>Bold</b>" })]);

    expect(html).not.toContain("<b>Bold");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt;");
  });

  it("uses only the v2 look", () => {
    const html = week([entry()]);

    for (const old of ["espresso", "champagne", "ivory", "sand-", "hairline", "forest-", "uppercase", "font-mono"]) expect(html, old).not.toContain(old);
  });
});
