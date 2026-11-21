import { colomboClock, colomboDate, toStartInstant } from "@/lib/booking-time";
import type { AppointmentStatus, AppointmentType } from "@/lib/booking";

// One confirmed appointment on the owner's calendar (GET /admin/calendar, docs/02-api-design.md, section 8). The API returns
// only confirmed appointments, in the order they happen. `title` is the service (or "Consultation") and the customer's name.
export type CalendarEntry = {
  id: number;
  refNo: string;
  type: AppointmentType;
  title: string;
  start: string;
  end: string;
  resourceId: number;
  status: AppointmentStatus;
};

export type CalendarView = "week" | "day" | "month";

// The three pills of the design. Only the week is drawn there; the day and the month are made from the same pieces.
export const CALENDAR_VIEWS: { view: CalendarView; label: string }[] = [
  { view: "week", label: "Week view" },
  { view: "day", label: "Day view" },
  { view: "month", label: "Month view" },
];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

// ?view=month in the address: one of the three words exactly, or the week.
export function parseCalendarView(value: string | string[] | undefined): CalendarView {
  const word = first(value);
  return word === "day" || word === "month" ? word : "week";
}

function isRealDate(date: string): boolean {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!parts) return false;
  const [year, month, day] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
  const time = new Date(Date.UTC(year, month - 1, day));
  return time.getUTCFullYear() === year && time.getUTCMonth() === month - 1 && time.getUTCDate() === day;
}

// ?date=2026-11-18 in the address: a real date, or today. A year so far off that it cannot be a diary is today too, so a
// made-up address cannot ask the API for something absurd.
export function parseCalendarDate(value: string | string[] | undefined, today: string): string {
  const text = first(value);
  if (text === undefined || !isRealDate(text)) return today;
  const year = Number(text.slice(0, 4));
  return year < 2000 || year > 2100 ? today : text;
}

const DAY = 24 * 60 * 60 * 1000;

function toMs(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function fromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

// Plain calendar arithmetic on dates, so no time zone can move a day.
export function addDays(date: string, days: number): string {
  return fromMs(toMs(date) + days * DAY);
}

// The Monday of the week a date is in: the design's weeks run Monday to Sunday.
export function mondayOf(date: string): string {
  return addDays(date, -((new Date(toMs(date)).getUTCDay() + 6) % 7));
}

function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

function lastDayOfMonth(date: string): string {
  const [year, month] = date.split("-").map(Number);
  return fromMs(Date.UTC(year, month, 0));
}

// The days a view shows: seven for a week, one for a day, and for a month whole weeks from the Monday on or before the 1st to
// the Sunday on or after the last day (so four to six weeks).
export function viewDays(view: CalendarView, date: string): string[] {
  if (view === "day") return [date];
  if (view === "week") {
    const monday = mondayOf(date);
    return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  }
  const first = mondayOf(monthStart(date));
  const last = addDays(mondayOf(lastDayOfMonth(date)), 6);
  const count = (toMs(last) - toMs(first)) / DAY + 1;
  return Array.from({ length: count }, (_, index) => addDays(first, index));
}

// What to ask the API for: the whole of the days shown, from Colombo's midnight to the next, as instants. `from` is included
// and `to` is not (docs/02), so the end is the midnight after the last day. A month's grid is at most 42 days, under the API's 62.
export function viewRange(view: CalendarView, date: string): { from: string; to: string } {
  const days = viewDays(view, date);
  const midnight = (day: string) => new Date(toStartInstant(day, "00:00") as string).toISOString();
  return { from: midnight(days[0]), to: midnight(addDays(days[days.length - 1], 1)) };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const dayOf = (date: string) => Number(date.slice(8, 10));
const monthOf = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1];

// What the toolbar says about the range, as the design does for a week ("9 — 15 November 2026"). A week that crosses a month
// names both, and one that crosses a year names both years.
export function rangeHeading(view: CalendarView, date: string): string {
  if (view === "day") return `${WEEKDAYS[new Date(toMs(date)).getUTCDay()]} ${dayOf(date)} ${monthOf(date)} ${date.slice(0, 4)}`;
  if (view === "month") return `${monthOf(date)} ${date.slice(0, 4)}`;

  const days = viewDays("week", date);
  const from = days[0];
  const to = days[6];
  if (from.slice(0, 7) === to.slice(0, 7)) return `${dayOf(from)} — ${dayOf(to)} ${monthOf(to)} ${to.slice(0, 4)}`;
  if (from.slice(0, 4) === to.slice(0, 4)) return `${dayOf(from)} ${monthOf(from)} — ${dayOf(to)} ${monthOf(to)} ${to.slice(0, 4)}`;
  return `${dayOf(from)} ${monthOf(from)} ${from.slice(0, 4)} — ${dayOf(to)} ${monthOf(to)} ${to.slice(0, 4)}`;
}

// Where Previous and Next go: a week by seven days, a day by one, and a month to the first of the month before or after.
export function stepDate(view: CalendarView, date: string, direction: 1 | -1): string {
  if (view === "week") return addDays(date, 7 * direction);
  if (view === "day") return addDays(date, direction);
  const [year, month] = date.split("-").map(Number);
  return fromMs(Date.UTC(year, month - 1 + direction, 1));
}

// The address of the calendar for a view and a date. The week is the default, and so is today.
export function calendarHref({ view, date }: { view?: CalendarView; date?: string }): string {
  const query = new URLSearchParams();
  if (view && view !== "week") query.set("view", view);
  if (date) query.set("date", date);
  const text = query.toString();
  return text ? `/admin/calendar?${text}` : "/admin/calendar";
}

// The API's title is "Hydra Facial · Nethmi Perera": the design's block shows the customer first and the service under it.
// Only the first separator splits, so a name that has one is kept whole.
export function splitTitle(title: string): { who: string; what: string } {
  const at = title.indexOf(" · ");
  return at === -1 ? { who: title, what: "" } : { who: title.slice(at + 3), what: title.slice(0, at) };
}

const FIRST_HOUR = 9;
const LAST_HOUR = 17;

// The rows of the grid: the design's 9.00 to 17.00, with a row added for each hour outside them that has an appointment, so none
// is ever left off the calendar. Only those hours are added, not every hour between, so the grid stays as short as the design's.
export function hoursToShow(entries: CalendarEntry[]): number[] {
  const hours = new Set<number>(Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, index) => FIRST_HOUR + index));
  for (const entry of entries) hours.add(Number(colomboClock(entry.start).slice(0, 2)));
  return [...hours].sort((a, b) => a - b);
}

// Each appointment under the day and the hour it starts, in Colombo time, earliest first within an hour.
export function placeEvents(entries: CalendarEntry[]): Map<string, Map<number, CalendarEntry[]>> {
  const placed = new Map<string, Map<number, CalendarEntry[]>>();
  const ordered = [...entries].sort((a, b) => a.start.localeCompare(b.start));
  for (const entry of ordered) {
    const date = colomboDate(entry.start);
    const hour = Number(colomboClock(entry.start).slice(0, 2));
    const day = placed.get(date) ?? new Map<number, CalendarEntry[]>();
    day.set(hour, [...(day.get(hour) ?? []), entry]);
    placed.set(date, day);
  }
  return placed;
}
