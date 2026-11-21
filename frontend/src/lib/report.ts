import { colomboDate } from "@/lib/booking-time";
import { formatPrice } from "@/lib/money";

// What the Monthly report tab needs from the API's report (docs/02-api-design.md, section 11): the month, the month before, a line
// for every material bought in either, and the total row. Money is a string with two decimals and a change is signed.
export type ReportLine = {
  materialId: number;
  material: string;
  unit: string;
  quantity: string;
  totalCost: string;
  previousTotalCost: string;
  change: string;
};

export type PurchaseReport = {
  title: string;
  month: string;
  previousMonth: string;
  lines: ReportLine[];
  total: string;
  previousTotal: string;
  change: string;
};

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// Colombo's month ("2026-11"), the one the report opens on: a purchase date is Colombo's calendar day.
export function currentMonth(now: Date): string {
  return colomboDate(now.toISOString()).slice(0, 7);
}

// A month some months before or after another, across the ends of years: "2026-01" less one is "2025-12".
export function shiftMonth(month: string, by: number): string {
  const index = Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1) + by;
  const year = Math.floor(index / 12);
  return `${String(year).padStart(4, "0")}-${String((index % 12) + 1).padStart(2, "0")}`;
}

export function monthName(month: string): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1];
}

// The same shape the API takes: four digits for the year (1000 to 2999), a dash, two digits for the month.
const MONTH = /^[12]\d{3}-(0[1-9]|1[0-2])$/;

// ?month=2026-09 in the address, or the current month when it is missing or is not one. The first is taken when the address
// repeats it.
export function parseReportMonth(value: string | string[] | undefined, current: string): string {
  const first = Array.isArray(value) ? value[0] : value;
  return first !== undefined && MONTH.test(first) ? first : current;
}

export type MonthPill = { month: string; label: string; chosen: boolean };

// The pills above the table: the design's last three months, oldest first. A month asked for outside them (an old bookmark) gets a
// pill of its own, so the page never shows a month it has no pill for. A month of another year says its year.
export function reportMonths(current: string, chosen: string): MonthPill[] {
  const recent = [shiftMonth(current, -2), shiftMonth(current, -1), current];
  const shown = recent.includes(chosen) ? recent : chosen < recent[0] ? [chosen, ...recent] : [...recent, chosen];
  const thisYear = current.slice(0, 4);
  return shown.map((month) => ({
    month,
    label: month.slice(0, 4) === thisYear ? monthName(month) : `${monthName(month)} ${month.slice(0, 4)}`,
    chosen: month === chosen,
  }));
}

// The address of the report for a month. The current month is the default, so its address has no month in it.
export function reportHref(month: string, current: string): string {
  return month === current ? "/admin/materials?tab=report" : `/admin/materials?tab=report&month=${month}`;
}

const CHANGE = /^(-?)((?:0|[1-9]\d*)(?:\.\d{1,2})?)$/;

// A change as the design writes it: "+ Rs. 10,500", "− Rs. 7,200" (a real minus sign) and "No change". The amount is formatted as
// text and never turned into a number, so nothing is rounded or added up here (rule R7: the server's figures are shown).
export function formatChange(change: string): string {
  const match = CHANGE.exec(change);
  if (!match) throw new RangeError(`Not a change: ${JSON.stringify(change)}`);
  if (/^0(\.0+)?$/.test(match[2])) return "No change";
  return `${match[1] === "-" ? "−" : "+"} ${formatPrice(match[2])}`;
}

// More spent is clay in the design, less is forest green, and no change is quiet.
export function changeTone(change: string): "rise" | "fall" | "none" {
  const match = CHANGE.exec(change);
  if (!match || /^0(\.0+)?$/.test(match[2])) return "none";
  return match[1] === "-" ? "fall" : "rise";
}
