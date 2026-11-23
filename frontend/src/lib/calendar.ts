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

// The three pills of the board (Admin-v2-Calendar): Week, Day and Month.
export const CALENDAR_VIEWS: { view: CalendarView; label: string }[] = [
  { view: "week", label: "Week" },
  { view: "day", label: "Day" },
  { view: "month", label: "Month" },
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
const MINUTES_IN_DAY = 24 * 60;

// One hour of the time grid is 48 px high (Admin-v2-Calendar), so a minute is 0.8 px.
export const HOUR_PX = 48;
const MIN_BLOCK_PX = 24;

function minutesOfDay(iso: string): number {
  const [hour, minute] = colomboClock(iso).split(":").map(Number);
  return hour * 60 + minute;
}

// An appointment as minutes of its own day: when it starts and when it ends, cut off at midnight (an appointment that runs past it is
// shown to the end of the day it starts on).
function spanOf(entry: CalendarEntry): { start: number; end: number } {
  const start = minutesOfDay(entry.start);
  const length = Math.max(1, Math.round((Date.parse(entry.end) - Date.parse(entry.start)) / 60000));
  return { start, end: Math.min(start + length, MINUTES_IN_DAY) };
}

// The rows of the time grid: the board's 9.00 to 17.00 (nine rows, the last running to 18.00), grown to hold every appointment that starts
// before 9 or ends after 18, so none is left off the calendar. The rows are one unbroken run of hours, because an appointment is drawn
// at the minute it starts and a gap in the hours would put it in the wrong place.
export function gridHours(entries: CalendarEntry[]): number[] {
  let first = FIRST_HOUR;
  let last = LAST_HOUR;
  for (const entry of entries) {
    const { start, end } = spanOf(entry);
    first = Math.min(first, Math.floor(start / 60));
    last = Math.max(last, Math.ceil(end / 60) - 1);
  }
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

// The appointments of each day, in Colombo's days, earliest first.
export function eventsByDay(entries: CalendarEntry[]): Map<string, CalendarEntry[]> {
  const days = new Map<string, CalendarEntry[]>();
  for (const entry of [...entries].sort((a, b) => a.start.localeCompare(b.start))) {
    const date = colomboDate(entry.start);
    days.set(date, [...(days.get(date) ?? []), entry]);
  }
  return days;
}

export type PlacedEvent = {
  entry: CalendarEntry;
  // Pixels from the top of the day's column, and its height.
  top: number;
  height: number;
  // Appointments that overlap in time (two people or rooms at once) share the column side by side: this one is `lane` of `lanes`.
  lane: number;
  lanes: number;
};

// Where a day's appointments go in its column of the time grid. The grid's first row is `firstHour`.
export function layoutDay(entries: CalendarEntry[], firstHour: number): PlacedEvent[] {
  const spans = entries.map((entry) => ({ entry, ...spanOf(entry) })).sort((a, b) => a.start - b.start || a.end - b.end);
  const placed: PlacedEvent[] = [];
  let cluster: typeof spans = [];
  let clusterEnd = -1;

  const flush = () => {
    const laneEnds: number[] = [];
    const lanes = cluster.map((item) => {
      let lane = laneEnds.findIndex((end) => end <= item.start);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = item.end;
      return lane;
    });
    cluster.forEach((item, index) =>
      placed.push({
        entry: item.entry,
        top: ((item.start - firstHour * 60) * HOUR_PX) / 60,
        height: Math.max(MIN_BLOCK_PX, ((item.end - item.start) * HOUR_PX) / 60),
        lane: lanes[index],
        lanes: laneEnds.length,
      }),
    );
    cluster = [];
  };

  for (const item of spans) {
    if (cluster.length > 0 && item.start >= clusterEnd) flush();
    cluster.push(item);
    clusterEnd = Math.max(clusterEnd, item.end);
  }
  if (cluster.length > 0) flush();
  return placed;
}
