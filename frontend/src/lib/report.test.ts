import { describe, expect, it } from "vitest";

import {
  changeTone,
  currentMonth,
  formatChange,
  monthName,
  parseReportMonth,
  reportHref,
  reportMonths,
  shiftMonth,
} from "@/lib/report";

describe("currentMonth", () => {
  it("is the month of Colombo's date", () => {
    expect(currentMonth(new Date("2026-11-18T06:00:00Z"))).toBe("2026-11");
    expect(currentMonth(new Date("2026-01-05T10:00:00Z"))).toBe("2026-01");
  });

  it("goes by Colombo's clock, so the evening of the last day in UTC is already the next month", () => {
    expect(currentMonth(new Date("2026-11-30T18:29:00Z"))).toBe("2026-11");
    expect(currentMonth(new Date("2026-11-30T18:30:00Z"))).toBe("2026-12");
    expect(currentMonth(new Date("2026-12-31T20:00:00Z"))).toBe("2027-01");
  });
});

describe("shiftMonth", () => {
  it("moves by months within a year", () => {
    expect(shiftMonth("2026-11", -1)).toBe("2026-10");
    expect(shiftMonth("2026-11", -2)).toBe("2026-09");
    expect(shiftMonth("2026-03", 1)).toBe("2026-04");
    expect(shiftMonth("2026-11", 0)).toBe("2026-11");
  });

  it("crosses the end and the start of a year", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-02", -2)).toBe("2025-12");
    expect(shiftMonth("2025-12", 1)).toBe("2026-01");
    expect(shiftMonth("2026-01", -13)).toBe("2024-12");
  });
});

describe("monthName", () => {
  it("is the full name, as the design's column headings and pills have it", () => {
    expect(monthName("2026-01")).toBe("January");
    expect(monthName("2026-09")).toBe("September");
    expect(monthName("2026-10")).toBe("October");
    expect(monthName("2026-11")).toBe("November");
    expect(monthName("2026-12")).toBe("December");
  });
});

describe("parseReportMonth", () => {
  it("takes a month written as the API wants it", () => {
    expect(parseReportMonth("2026-09", "2026-11")).toBe("2026-09");
    expect(parseReportMonth("2025-12", "2026-11")).toBe("2025-12");
  });

  it("takes the first when the address repeats it", () => {
    expect(parseReportMonth(["2026-09", "2026-10"], "2026-11")).toBe("2026-09");
    expect(parseReportMonth([], "2026-11")).toBe("2026-11");
  });

  it("is the current month when there is none or it is not a month", () => {
    for (const bad of [undefined, "", "2026-13", "2026-00", "2026-9", "26-09", "September", "2026-09-01", " 2026-09", "20260-09", "0999-12", "3000-01"]) {
      expect(parseReportMonth(bad, "2026-11"), `${bad}`).toBe("2026-11");
    }
  });
});

describe("reportMonths", () => {
  it("is the last three months, oldest first, with the current one chosen by default", () => {
    expect(reportMonths("2026-11", "2026-11")).toEqual([
      { month: "2026-09", label: "September", chosen: false },
      { month: "2026-10", label: "October", chosen: false },
      { month: "2026-11", label: "November", chosen: true },
    ]);
  });

  it("chooses the one asked for", () => {
    const months = reportMonths("2026-11", "2026-10");

    expect(months.map((month) => month.chosen)).toEqual([false, true, false]);
  });

  it("names the year of a month that is not in the current year", () => {
    expect(reportMonths("2026-01", "2026-01")).toEqual([
      { month: "2025-11", label: "November 2025", chosen: false },
      { month: "2025-12", label: "December 2025", chosen: false },
      { month: "2026-01", label: "January", chosen: true },
    ]);
  });

  it("adds an older month that was asked for, first and chosen, so the page never shows a month it has no pill for", () => {
    const months = reportMonths("2026-11", "2026-05");

    expect(months.map((month) => [month.month, month.label, month.chosen])).toEqual([
      ["2026-05", "May", true],
      ["2026-09", "September", false],
      ["2026-10", "October", false],
      ["2026-11", "November", false],
    ]);
  });

  it("names the year of an older month from another year", () => {
    expect(reportMonths("2026-11", "2025-03")[0]).toEqual({ month: "2025-03", label: "March 2025", chosen: true });
  });

  it("adds a month ahead too, after the others", () => {
    const months = reportMonths("2026-11", "2027-02");

    expect(months.map((month) => [month.month, month.label, month.chosen])).toEqual([
      ["2026-09", "September", false],
      ["2026-10", "October", false],
      ["2026-11", "November", false],
      ["2027-02", "February 2027", true],
    ]);
  });
});

describe("reportHref", () => {
  it("is the report tab, with the month in the address unless it is the current one", () => {
    expect(reportHref("2026-11", "2026-11")).toBe("/admin/materials?tab=report");
    expect(reportHref("2026-10", "2026-11")).toBe("/admin/materials?tab=report&month=2026-10");
    expect(reportHref("2025-12", "2026-11")).toBe("/admin/materials?tab=report&month=2025-12");
  });
});

// The design writes a change as "+ Rs. 10,500", "− Rs. 7,200" (a real minus sign) and "No change".
describe("formatChange", () => {
  it("puts a plus before a rise and a minus sign before a fall", () => {
    expect(formatChange("10500.00")).toBe("+ Rs. 10,500");
    expect(formatChange("-7200.00")).toBe("− Rs. 7,200");
    expect(formatChange("18500.00")).toBe("+ Rs. 18,500");
  });

  it("keeps the cents when there are any", () => {
    expect(formatChange("10500.50")).toBe("+ Rs. 10,500.50");
    expect(formatChange("-0.01")).toBe("− Rs. 0.01");
  });

  it("says no change for nothing, whatever its decimals", () => {
    expect(formatChange("0.00")).toBe("No change");
    expect(formatChange("0")).toBe("No change");
    expect(formatChange("-0.00")).toBe("No change");
  });

  it("uses the minus sign, not a hyphen", () => {
    expect(formatChange("-7200.00").charCodeAt(0)).toBe(0x2212);
    expect(formatChange("-7200.00")).not.toContain("-");
  });

  it("refuses text that is not an amount of money", () => {
    for (const bad of ["", "abc", "+5.00", "1.234", "--5"]) expect(() => formatChange(bad)).toThrow(RangeError);
  });
});

// More spent is clay (the design's #8E432F), less is forest green, no change is quiet.
describe("changeTone", () => {
  it("is a rise for more spent, a fall for less, and none for the same", () => {
    expect(changeTone("10500.00")).toBe("rise");
    expect(changeTone("0.01")).toBe("rise");
    expect(changeTone("-7200.00")).toBe("fall");
    expect(changeTone("-0.01")).toBe("fall");
    expect(changeTone("0.00")).toBe("none");
    expect(changeTone("-0.00")).toBe("none");
  });
});
