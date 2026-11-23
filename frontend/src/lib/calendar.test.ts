import { describe, expect, it } from "vitest";

import {
  CALENDAR_VIEWS,
  addDays,
  calendarHref,
  HOUR_PX,
  eventsByDay,
  gridHours,
  layoutDay,
  mondayOf,
  parseCalendarDate,
  parseCalendarView,
  rangeHeading,
  splitTitle,
  stepDate,
  viewDays,
  viewRange,
  type CalendarEntry,
} from "@/lib/calendar";

const TODAY = "2026-11-18"; // a Wednesday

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

describe("CALENDAR_VIEWS", () => {
  it("are the board's three, Week first, written as its pills are", () => {
    expect(CALENDAR_VIEWS).toEqual([
      { view: "week", label: "Week" },
      { view: "day", label: "Day" },
      { view: "month", label: "Month" },
    ]);
  });
});

describe("parseCalendarView", () => {
  it("takes the three words, and the week for anything else", () => {
    expect(parseCalendarView("day")).toBe("day");
    expect(parseCalendarView("month")).toBe("month");
    expect(parseCalendarView("week")).toBe("week");
    for (const value of [undefined, "", "Day", "year", ["x"]]) expect(parseCalendarView(value as string | string[] | undefined), String(value)).toBe("week");
  });

  it("takes the first when the address repeats it", () => {
    expect(parseCalendarView(["month", "day"])).toBe("month");
  });
});

describe("parseCalendarDate", () => {
  it("takes a real date from the address", () => {
    expect(parseCalendarDate("2026-12-01", TODAY)).toBe("2026-12-01");
  });

  it("falls back to today for anything that is not a real date", () => {
    for (const value of [undefined, "", "tomorrow", "2026-13-01", "2026-02-30", "26-11-2026", "2026-11-1", ["x"]]) {
      expect(parseCalendarDate(value as string | string[] | undefined, TODAY), String(value)).toBe(TODAY);
    }
  });

  it("falls back to today for a date so far away it is not a diary", () => {
    expect(parseCalendarDate("1999-01-01", TODAY)).toBe(TODAY);
    expect(parseCalendarDate("2999-01-01", TODAY)).toBe(TODAY);
  });
});

describe("addDays and mondayOf", () => {
  it("add days by the calendar, across months, years and a leap day", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-11-18", -18)).toBe("2026-10-31");
    expect(addDays("2026-11-18", 0)).toBe("2026-11-18");
  });

  it("find the Monday of the week, the design's first day", () => {
    expect(mondayOf("2026-11-18")).toBe("2026-11-16");
    expect(mondayOf("2026-11-16")).toBe("2026-11-16");
    expect(mondayOf("2026-11-22")).toBe("2026-11-16");
    expect(mondayOf("2026-11-23")).toBe("2026-11-23");
  });
});

describe("viewDays", () => {
  it("is the seven days Monday to Sunday for a week, as the design draws it", () => {
    expect(viewDays("week", "2026-11-18")).toEqual(["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22"]);
  });

  it("is the day itself for a day", () => {
    expect(viewDays("day", "2026-11-18")).toEqual(["2026-11-18"]);
  });

  it("is whole weeks for a month, from the Monday on or before the 1st to the Sunday on or after the last day", () => {
    const days = viewDays("month", "2026-11-18");

    expect(days[0]).toBe("2026-10-26");
    expect(days.at(-1)).toBe("2026-12-06");
    expect(days).toHaveLength(42);
    expect(days.length % 7).toBe(0);
  });

  it("is five weeks for a month that fits, and six for one that needs it", () => {
    expect(viewDays("month", "2027-02-10")).toHaveLength(28);
    expect(viewDays("month", "2026-02-10")).toHaveLength(35);
    expect(viewDays("month", "2026-08-10")).toHaveLength(42);
    expect(viewDays("month", "2026-12-10")).toHaveLength(35);
  });
});

describe("viewRange", () => {
  it("asks the API for the whole of the days shown, as instants, with the end not included", () => {
    expect(viewRange("week", "2026-11-18")).toEqual({
      from: "2026-11-15T18:30:00.000Z",
      to: "2026-11-22T18:30:00.000Z",
    });
    expect(viewRange("day", "2026-11-18")).toEqual({
      from: "2026-11-17T18:30:00.000Z",
      to: "2026-11-18T18:30:00.000Z",
    });
  });

  it("covers the whole grid for a month, which is never longer than the API's 62 days", () => {
    const range = viewRange("month", "2026-08-10");

    expect(range.from).toBe("2026-07-26T18:30:00.000Z");
    expect(new Date(range.to).getTime() - new Date(range.from).getTime()).toBe(42 * 24 * 60 * 60 * 1000);
  });
});

describe("rangeHeading", () => {
  it("writes a week as the design does, with an em dash and the month and year once when it is one month", () => {
    expect(rangeHeading("week", "2026-11-11")).toBe("9 — 15 November 2026");
  });

  it("names both months when the week crosses one, and both years across a year end", () => {
    expect(rangeHeading("week", "2026-11-30")).toBe("30 November — 6 December 2026");
    expect(rangeHeading("week", "2026-12-30")).toBe("28 December 2026 — 3 January 2027");
  });

  it("writes a day in full, and a month as its name and year", () => {
    expect(rangeHeading("day", "2026-11-18")).toBe("Wednesday 18 November 2026");
    expect(rangeHeading("month", "2026-11-18")).toBe("November 2026");
  });
});

describe("stepDate", () => {
  it("moves a week by seven days, a day by one, and a month to the first of the next or last", () => {
    expect(stepDate("week", "2026-11-18", 1)).toBe("2026-11-25");
    expect(stepDate("week", "2026-11-18", -1)).toBe("2026-11-11");
    expect(stepDate("day", "2026-11-18", 1)).toBe("2026-11-19");
    expect(stepDate("day", "2026-11-01", -1)).toBe("2026-10-31");
    expect(stepDate("month", "2026-11-18", 1)).toBe("2026-12-01");
    expect(stepDate("month", "2026-11-18", -1)).toBe("2026-10-01");
    expect(stepDate("month", "2026-12-18", 1)).toBe("2027-01-01");
    expect(stepDate("month", "2026-01-18", -1)).toBe("2025-12-01");
  });
});

describe("calendarHref", () => {
  it("is the plain calendar for this week", () => {
    expect(calendarHref({})).toBe("/admin/calendar");
  });

  it("adds the view unless it is the week, and the date when there is one", () => {
    expect(calendarHref({ view: "week" })).toBe("/admin/calendar");
    expect(calendarHref({ view: "day" })).toBe("/admin/calendar?view=day");
    expect(calendarHref({ view: "month", date: "2026-12-01" })).toBe("/admin/calendar?view=month&date=2026-12-01");
    expect(calendarHref({ date: "2026-11-25" })).toBe("/admin/calendar?date=2026-11-25");
  });
});

describe("splitTitle", () => {
  it("splits the API's title into who and what, as the design's block shows them", () => {
    expect(splitTitle("Hydra Facial · Nethmi Perera")).toEqual({ who: "Nethmi Perera", what: "Hydra Facial" });
    expect(splitTitle("Consultation · Dinuka Jayawardena")).toEqual({ who: "Dinuka Jayawardena", what: "Consultation" });
  });

  it("splits at the first separator only, so a name that has one is kept whole", () => {
    expect(splitTitle("Facials · A · B")).toEqual({ who: "A · B", what: "Facials" });
  });

  it("keeps a title with no separator as the name", () => {
    expect(splitTitle("Nethmi Perera")).toEqual({ who: "Nethmi Perera", what: "" });
  });
});

describe("the time grid's scale", () => {
  it("is 48 px an hour, as the board draws it, so a minute is 0.8 px", () => {
    expect(HOUR_PX).toBe(48);
    expect(layoutDay([entry({ start: "2026-11-20T05:30:00Z", end: "2026-11-20T06:30:00Z" })], 9)[0]).toMatchObject({ top: 96, height: 48 });
  });
});

describe("gridHours", () => {
  it("is the board's nine rows, 9.00 to 17.00 (the last runs to 18.00), when nothing falls outside them", () => {
    expect(gridHours([])).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(gridHours([entry()])).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17]);
    // ends exactly at 18.00: the 17.00 row holds it
    expect(gridHours([entry({ start: "2026-11-20T11:30:00Z", end: "2026-11-20T12:30:00Z" })])).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17]);
  });

  it("grows at the top for an appointment that starts before 9, so none is left off the calendar", () => {
    expect(gridHours([entry({ start: "2026-11-20T02:30:00Z", end: "2026-11-20T03:30:00Z" })])).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
  });

  it("grows at the bottom for one that ends after 18.00", () => {
    expect(gridHours([entry({ start: "2026-11-20T12:00:00Z", end: "2026-11-20T13:00:00Z" })])).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
  });

  it("is one unbroken run of hours, because an appointment is drawn at its minute and a gap would put it in the wrong place", () => {
    const hours = gridHours([
      entry({ start: "2026-11-20T19:00:00Z", end: "2026-11-20T19:30:00Z" }),
      entry({ start: "2026-11-20T13:00:00Z", end: "2026-11-20T13:30:00Z" }),
    ]);

    expect(hours[0]).toBe(0);
    expect(hours.at(-1)).toBe(18);
    expect(hours).toHaveLength(19);
    hours.forEach((hour, index) => expect(hour).toBe(index));
  });

  it("stops at midnight for an appointment that runs past it", () => {
    const hours = gridHours([entry({ start: "2026-11-20T16:30:00Z", end: "2026-11-20T20:30:00Z" })]);

    expect(hours.at(-1)).toBe(23);
  });
});

describe("eventsByDay", () => {
  it("groups the appointments under Colombo's days, earliest first", () => {
    const late = entry({ id: 2, refNo: "BKG-000002", start: "2026-11-20T08:00:00Z", end: "2026-11-20T09:00:00Z" });
    const early = entry({ id: 1, refNo: "BKG-000001", start: "2026-11-20T05:30:00Z", end: "2026-11-20T06:00:00Z" });
    const grouped = eventsByDay([late, early]);

    expect(grouped.get("2026-11-20")?.map((item) => item.refNo)).toEqual(["BKG-000001", "BKG-000002"]);
  });

  it("uses the day in Colombo, not in UTC", () => {
    const grouped = eventsByDay([entry({ start: "2026-11-20T19:00:00Z", end: "2026-11-20T19:30:00Z" })]);

    expect(grouped.get("2026-11-21")?.length).toBe(1);
    expect(grouped.has("2026-11-20")).toBe(false);
  });

  it("has nothing for an empty diary", () => {
    expect(eventsByDay([]).size).toBe(0);
  });
});

describe("layoutDay", () => {
  it("puts an appointment at the minute it starts, 48 px an hour, and gives it its length", () => {
    // 11.00 to 12.00 in Colombo; the grid starts at 9
    const [placed] = layoutDay([entry({ start: "2026-11-20T05:30:00Z", end: "2026-11-20T06:30:00Z" })], 9);

    expect(placed.top).toBe(2 * HOUR_PX);
    expect(placed.height).toBe(HOUR_PX);
    expect(placed).toMatchObject({ lane: 0, lanes: 1 });
  });

  it("places half hours and 45 minutes exactly: 0.8 px a minute", () => {
    const [half] = layoutDay([entry({ start: "2026-11-20T04:30:00Z", end: "2026-11-20T05:00:00Z" })], 9); // 10.00 to 10.30
    const [quarter] = layoutDay([entry({ start: "2026-11-20T05:15:00Z", end: "2026-11-20T06:00:00Z" })], 9); // 10.45 to 11.30

    expect(half.top).toBe(HOUR_PX);
    expect(half.height).toBe(HOUR_PX / 2);
    expect(quarter.top).toBeCloseTo(1.75 * HOUR_PX, 5);
    expect(quarter.height).toBeCloseTo(0.75 * HOUR_PX, 5);
  });

  it("measures from the grid's first row, which can be earlier than 9", () => {
    const [placed] = layoutDay([entry({ start: "2026-11-20T03:30:00Z", end: "2026-11-20T04:00:00Z" })], 8); // 09.00 to 09.30

    expect(placed.top).toBe(HOUR_PX);
  });

  it("never draws a block shorter than a line of text, whatever the appointment's length", () => {
    const [placed] = layoutDay([entry({ start: "2026-11-20T04:30:00Z", end: "2026-11-20T04:40:00Z" })], 9);

    expect(placed.height).toBe(24);
  });

  it("puts appointments that overlap side by side in lanes, and those that only touch one above the other", () => {
    const a = entry({ id: 1, start: "2026-11-20T04:30:00Z", end: "2026-11-20T05:30:00Z" }); // 10.00 to 11.00
    const b = entry({ id: 2, start: "2026-11-20T05:00:00Z", end: "2026-11-20T06:00:00Z" }); // 10.30 to 11.30 (overlaps a)
    const c = entry({ id: 3, start: "2026-11-20T05:30:00Z", end: "2026-11-20T06:30:00Z" }); // 11.00 to 12.00 (starts when a ends, overlaps b)
    const d = entry({ id: 4, start: "2026-11-20T09:00:00Z", end: "2026-11-20T10:00:00Z" }); // 14.30 to 15.30 (alone)
    const placed = layoutDay([d, c, b, a], 9);
    const by = (id: number) => placed.find((item) => item.entry.id === id)!;

    expect([by(1).lane, by(2).lane, by(3).lane]).toEqual([0, 1, 0]);
    expect(by(1).lanes).toBe(2);
    expect(by(2).lanes).toBe(2);
    expect(by(3).lanes).toBe(2);
    expect(by(4)).toMatchObject({ lane: 0, lanes: 1 });
  });

  it("does not narrow an appointment because of ones it does not overlap: a chain that only touches keeps its full width", () => {
    const a = entry({ id: 1, start: "2026-11-20T04:30:00Z", end: "2026-11-20T05:30:00Z" }); // 10.00 to 11.00
    const c = entry({ id: 3, start: "2026-11-20T05:30:00Z", end: "2026-11-20T06:30:00Z" }); // 11.00 to 12.00
    const d = entry({ id: 4, start: "2026-11-20T06:00:00Z", end: "2026-11-20T07:00:00Z" }); // 11.30 to 12.30 (overlaps c, not a)
    const placed = layoutDay([a, c, d], 9);

    expect(placed.find((item) => item.entry.id === 1)).toMatchObject({ lane: 0, lanes: 1 });
    expect(placed.find((item) => item.entry.id === 3)?.lanes).toBe(2);
    expect(placed.find((item) => item.entry.id === 4)?.lanes).toBe(2);
  });

  it("has nothing for an empty day", () => {
    expect(layoutDay([], 9)).toEqual([]);
  });
});
