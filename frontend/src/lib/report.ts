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

// The address of the by-material report for a month. The current month is the default, so its address has no month in it.
export function reportHref(month: string, current: string): string {
  return month === current ? "/admin/materials?tab=reports" : `/admin/materials?tab=reports&month=${month}`;
}

// --- the purchases tab ----------------------------------------------------------------------------------------------------

// ?month=2026-09 or ?month=all in the address, or the current month when it is neither. The first is taken when the address repeats it.
export function parsePurchaseMonth(value: string | string[] | undefined, current: string): string {
  const first = Array.isArray(value) ? value[0] : value;
  return first === "all" ? "all" : parseReportMonth(first, current);
}

export type PurchasePill = { month: string; label: string; chosen: boolean };

// The pills above the purchases, as the board draws them: this month, the month before, the one before that, and All. A month asked for
// outside them (an old bookmark) gets a pill of its own, so the page never shows a month it has no pill for.
export function purchaseMonths(current: string, chosen: string): PurchasePill[] {
  const recent = [current, shiftMonth(current, -1), shiftMonth(current, -2)];
  const months = chosen === "all" || recent.includes(chosen) ? recent : [...recent, chosen];
  const thisYear = current.slice(0, 4);
  return [
    ...months.map((month) => ({
      month,
      label: month.slice(0, 4) === thisYear ? monthName(month) : `${monthName(month)} ${month.slice(0, 4)}`,
      chosen: month === chosen,
    })),
    { month: "all", label: "All", chosen: chosen === "all" },
  ];
}

// The first and last day of a month, as the dates the purchase history asks for ("2026-11-01" and "2026-11-30").
export function monthDates(month: string): { from: string; to: string } {
  const year = Number(month.slice(0, 4));
  const number = Number(month.slice(5, 7));
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

// The line under the purchases: "December so far" while the month is not over, and "November" once it is. It is the API's total for that
// month; there is none for All.
export function purchasesTotalLabel(month: string, current: string): string {
  return month === current ? `${monthName(month)} so far` : monthName(month);
}

// --- the year chart -------------------------------------------------------------------------------------------------------

// One month of the API's comparison (docs/02-api-design.md, section 11): its total and the change from the month before. The year chart
// draws the total only.
export type MonthTotal = { month: string; total: string; changeFromPrevious: string; changePercent?: string };

export type YearReport = { title: string; months: MonthTotal[] };

// The two years the chart has pills for: this one and the one before.
export function reportYears(current: string): string[] {
  const year = Number(current.slice(0, 4));
  return [String(year), String(year - 1)];
}

export type YearBar = { month: string; name: string; amount: string; percent: number; partial: boolean; future: boolean };

// A year's twelve bars, as the board draws them: each as long as its month's total against the largest month of the year (so the largest is
// full), the month that is still going on marked as partial, and the months to come left empty. The lengths are a picture of the API's totals,
// so this is the one place they are turned into numbers; the amounts are written from the API's own text.
export function yearBars(months: MonthTotal[], current: string): YearBar[] {
  const largest = Math.max(0, ...months.map((entry) => Number(entry.total)));
  return months.map((entry) => ({
    month: entry.month,
    name: monthName(entry.month),
    amount: entry.month > current ? "—" : formatPrice(entry.total),
    percent: largest > 0 ? Math.round((Number(entry.total) / largest) * 100) : 0,
    partial: entry.month === current,
    future: entry.month > current,
  }));
}

// The sentence under the chart: the board's, with the part about the month still going on only when the year is the current one.
export function yearNote(year: string, current: string): string {
  const closing = "Every figure here comes from the purchases you recorded; nothing is estimated.";
  return year === current.slice(0, 4) ? `${monthName(current)} is part way through, which is why its bar is short. ${closing}` : closing;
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
