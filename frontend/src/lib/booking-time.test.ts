import { describe, expect, it } from "vitest";

import {
  TIME_SLOTS,
  calendarDays,
  colomboClock,
  colomboDate,
  colomboNow,
  describeDay,
  formatSlotTime,
  isSlotOpen,
  keepSlot,
  monthCaption,
  shortDay,
  toRequestedStart,
  toStartInstant,
} from "@/lib/booking-time";

// Colombo is UTC+05:30 all year (no daylight saving), so 2026-11-25 04:30Z is 10:00 there.
const MORNING = new Date("2026-11-25T04:30:00Z");

describe("colomboNow", () => {
  it("gives the date and the minutes since midnight in Colombo, not in the browser's zone", () => {
    expect(colomboNow(MORNING)).toEqual({ date: "2026-11-25", minutes: 600 });
  });

  it("turns over to the next day at Colombo midnight (18:30 UTC)", () => {
    expect(colomboNow(new Date("2026-11-25T18:29:00Z"))).toEqual({ date: "2026-11-25", minutes: 23 * 60 + 59 });
    expect(colomboNow(new Date("2026-11-25T18:30:00Z"))).toEqual({ date: "2026-11-26", minutes: 0 });
  });

  it("is right across a year end", () => {
    expect(colomboNow(new Date("2026-12-31T20:00:00Z"))).toEqual({ date: "2027-01-01", minutes: 90 });
  });
});

describe("TIME_SLOTS", () => {
  it("are the design's six, written the way the design writes them", () => {
    expect(TIME_SLOTS).toEqual(["9.30", "11.00", "12.30", "14.00", "15.30", "16.30"]);
  });
});

describe("toRequestedStart", () => {
  it("builds the instant the API wants, with Colombo's offset", () => {
    expect(toRequestedStart("2026-11-25", "11.00")).toBe("2026-11-25T11:00:00+05:30");
  });

  it("pads a single digit hour", () => {
    expect(toRequestedStart("2026-11-25", "9.30")).toBe("2026-11-25T09:30:00+05:30");
  });

  it("means the same moment as the Colombo wall clock says", () => {
    expect(new Date(toRequestedStart("2026-11-25", "16.30")).toISOString()).toBe("2026-11-25T11:00:00.000Z");
  });
});

describe("formatSlotTime", () => {
  it("shows an instant as Colombo's clock in the design's form, whatever the zone of the browser", () => {
    expect(formatSlotTime("2026-11-25T05:30:00Z")).toBe("11.00");
    expect(formatSlotTime("2026-11-25T04:00:00Z")).toBe("9.30");
    expect(formatSlotTime("2026-11-25T11:00:00Z")).toBe("16.30");
  });

  it("keeps the hour of an evening or early morning time", () => {
    expect(formatSlotTime("2026-11-25T00:00:00Z")).toBe("5.30");
    expect(formatSlotTime("2026-11-25T14:45:00Z")).toBe("20.15");
  });

  it("is the same as the clock the slot was built from", () => {
    for (const slot of TIME_SLOTS) {
      expect(formatSlotTime(toRequestedStart("2026-11-25", slot))).toBe(slot);
    }
  });

  it("gives back what it was given when it is not a time", () => {
    expect(formatSlotTime("not a time")).toBe("not a time");
  });
});

describe("calendarDays", () => {
  it("is 28 days that start on the Monday of the week the visitor is in, so the weekday headings line up", () => {
    // 2026-11-25 is a Wednesday.
    const days = calendarDays("2026-11-25");

    expect(days).toHaveLength(28);
    expect(days[0].date).toBe("2026-11-23");
    expect(days[27].date).toBe("2026-12-20");
    expect(days.map((day) => day.weekday).slice(0, 8)).toEqual([0, 1, 2, 3, 4, 5, 6, 0]);
  });

  it("starts on today when today is a Monday", () => {
    const days = calendarDays("2026-11-23");

    expect(days[0].date).toBe("2026-11-23");
    expect(days[0].past).toBe(false);
  });

  it("ends the week on Sunday and starts the next on Monday even when today is a Sunday", () => {
    const days = calendarDays("2026-11-29");

    expect(days[0].date).toBe("2026-11-23");
    expect(days[6].date).toBe("2026-11-29");
    expect(days[6].past).toBe(false);
  });

  it("marks the days before today as past and today and later as open, as the design greys the early days", () => {
    const days = calendarDays("2026-11-25");

    expect(days.filter((day) => day.past).map((day) => day.date)).toEqual(["2026-11-23", "2026-11-24"]);
    expect(days[2].date).toBe("2026-11-25");
    expect(days[2].past).toBe(false);
  });

  it("numbers the days as the design does (the day of the month), across a month and a year end", () => {
    const days = calendarDays("2026-12-30");

    expect(days.slice(0, 7).map((day) => day.day)).toEqual([28, 29, 30, 31, 1, 2, 3]);
    expect(days[4].date).toBe("2027-01-01");
  });

  it("copes with a leap day", () => {
    const days = calendarDays("2028-02-28");

    expect(days.map((day) => day.date)).toContain("2028-02-29");
    expect(days.map((day) => day.date)).toContain("2028-03-01");
    expect(new Set(days.map((day) => day.date)).size).toBe(28);
  });

  it("starts each month's first day with its name so a run of numbers across two months is not confusing", () => {
    const days = calendarDays("2026-11-25");
    const first = days.find((day) => day.date === "2026-12-01");

    expect(first?.monthStart).toBe(true);
    expect(days.filter((day) => day.monthStart).map((day) => day.date)).toEqual(["2026-12-01"]);
  });
});

describe("monthCaption", () => {
  it("names the month when the days are in one month", () => {
    expect(monthCaption([{ date: "2026-11-02" }, { date: "2026-11-29" }])).toBe("November 2026");
  });

  it("names both months when the days run across two", () => {
    expect(monthCaption([{ date: "2026-11-23" }, { date: "2026-12-20" }])).toBe("November to December 2026");
  });

  it("names both years across a year end", () => {
    expect(monthCaption([{ date: "2026-12-28" }, { date: "2027-01-24" }])).toBe("December 2026 to January 2027");
  });
});

describe("describeDay", () => {
  it("says the day in full, for a screen reader", () => {
    expect(describeDay("2026-11-25")).toBe("Wednesday 25 November 2026");
    expect(describeDay("2027-01-01")).toBe("Friday 1 January 2027");
  });
});

describe("isSlotOpen", () => {
  const now = { date: "2026-11-25", minutes: 12 * 60 };

  it("is open on any later day", () => {
    for (const slot of TIME_SLOTS) expect(isSlotOpen("2026-11-26", slot, now), slot).toBe(true);
  });

  it("is closed on a day that has gone", () => {
    expect(isSlotOpen("2026-11-24", "16.30", now)).toBe(false);
  });

  it("on today is closed once the time has passed and open after it", () => {
    expect(isSlotOpen("2026-11-25", "9.30", now)).toBe(false);
    expect(isSlotOpen("2026-11-25", "11.00", now)).toBe(false);
    expect(isSlotOpen("2026-11-25", "12.30", now)).toBe(true);
    expect(isSlotOpen("2026-11-25", "16.30", now)).toBe(true);
  });

  it("is closed at the very minute the slot starts, because the API wants a time in the future", () => {
    expect(isSlotOpen("2026-11-25", "12.30", { date: "2026-11-25", minutes: 12 * 60 + 30 })).toBe(false);
    expect(isSlotOpen("2026-11-25", "12.30", { date: "2026-11-25", minutes: 12 * 60 + 29 })).toBe(true);
  });
});

// When a different day is chosen, a time that had been chosen stays only if it can still be asked for on that day.
describe("keepSlot", () => {
  const now = { date: "2026-11-25", minutes: 12 * 60 };

  it("keeps nothing chosen as nothing chosen", () => {
    expect(keepSlot("2026-11-25", "", now)).toBe(true);
  });

  it("keeps a time that is still open on the new day", () => {
    expect(keepSlot("2026-11-26", "9.30", now)).toBe(true);
    expect(keepSlot("2026-11-25", "14.00", now)).toBe(true);
  });

  it("drops a time that has already passed on the new day (today)", () => {
    expect(keepSlot("2026-11-25", "9.30", now)).toBe(false);
  });

  it("keeps the time while the page does not yet know today's date", () => {
    expect(keepSlot("2026-11-25", "9.30", null)).toBe(true);
  });
});

// The owner's Confirm and Reschedule dialogs use the browser's own date and time inputs, which speak "2026-11-25" and
// "11:00" (24 hour). Both are Colombo's, whatever zone the browser is in.
describe("colomboDate and colomboClock", () => {
  it("read an instant as Colombo's date and 24 hour clock, in the forms a date input and a time input take", () => {
    expect(colomboDate("2026-11-25T05:30:00Z")).toBe("2026-11-25");
    expect(colomboClock("2026-11-25T05:30:00Z")).toBe("11:00");
  });

  it("move to the next day after 18:30 UTC, and pad the hour", () => {
    expect(colomboDate("2026-11-25T18:30:00Z")).toBe("2026-11-26");
    expect(colomboClock("2026-11-25T18:30:00Z")).toBe("00:00");
    expect(colomboClock("2026-11-25T03:45:00Z")).toBe("09:15");
    expect(colomboClock("2026-11-25T14:45:00Z")).toBe("20:15");
  });

  it("give back an empty string for something that is not a time, so a field is simply left empty", () => {
    expect(colomboDate("nope")).toBe("");
    expect(colomboClock("nope")).toBe("");
  });
});

describe("toStartInstant", () => {
  it("builds the instant the API wants from a date and a time, with Colombo's offset", () => {
    expect(toStartInstant("2026-11-25", "11:00")).toBe("2026-11-25T11:00:00+05:30");
    expect(toStartInstant("2026-11-25", "09:05")).toBe("2026-11-25T09:05:00+05:30");
  });

  it("is the same moment as the clock says in Colombo", () => {
    expect(new Date(toStartInstant("2026-11-25", "16:30") as string).toISOString()).toBe("2026-11-25T11:00:00.000Z");
  });

  it("is what colomboDate and colomboClock read back", () => {
    const iso = toStartInstant("2026-11-25", "14:00") as string;

    expect(colomboDate(iso)).toBe("2026-11-25");
    expect(colomboClock(iso)).toBe("14:00");
  });

  it("is nothing when the date or the time is missing or is not one, so nothing half-made is ever sent", () => {
    expect(toStartInstant("", "11:00")).toBeNull();
    expect(toStartInstant("2026-11-25", "")).toBeNull();
    expect(toStartInstant("25/11/2026", "11:00")).toBeNull();
    expect(toStartInstant("2026-11-25", "11")).toBeNull();
    expect(toStartInstant("2026-11-25", "24:00")).toBeNull();
    expect(toStartInstant("2026-11-25", "25:00")).toBeNull();
    expect(toStartInstant("2026-11-25", "11:60")).toBeNull();
    expect(toStartInstant("2026-13-40", "11:00")).toBeNull();
  });
});

// "Tue 8 Dec": the dashboard's short day, from a Colombo date.
describe("shortDay", () => {
  it("writes the weekday, the day and the month, with no leading zero and no year", () => {
    expect(shortDay("2026-12-08")).toBe("Tue 8 Dec");
    expect(shortDay("2026-11-01")).toBe("Sun 1 Nov");
    expect(shortDay("2026-09-30")).toBe("Wed 30 Sep");
  });
});
