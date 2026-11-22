// Dates and times for the consultation request form. The salon is in Sri Lanka, so every date and time the customer picks
// or reads is Colombo's, whatever zone their browser or this server is in. Colombo is UTC+05:30 all year (no daylight
// saving), which is why an instant can be written with a fixed "+05:30".

// The six times the design offers. They are only suggestions: the owner confirms an actual time (rule R2), so nothing is
// marked "taken" and no availability is asked for.
export const TIME_SLOTS = ["9.30", "11.00", "12.30", "14.00", "15.30", "16.30"] as const;

const COLOMBO = "Asia/Colombo";
const OFFSET = "+05:30";

const CLOCK_PARTS = new Intl.DateTimeFormat("en-GB", {
  timeZone: COLOMBO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function clockParts(time: Date): Record<string, string> {
  const parts: Record<string, string> = {};
  for (const part of CLOCK_PARTS.formatToParts(time)) parts[part.type] = part.value;
  return parts;
}

export type ColomboNow = { date: string; minutes: number };

// Today's date in Colombo ("2026-11-25") and how many minutes of it have gone.
export function colomboNow(now: Date): ColomboNow {
  const parts = clockParts(now);
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

// "9.30" is the clock time 09:30. The slot is written the way the design writes it.
function slotMinutes(slot: string): number {
  const [hour, minute] = slot.split(".");
  return Number(hour) * 60 + Number(minute);
}

// The instant the API asks for (ISO 8601 with an offset), for a date and one of the slots.
export function toRequestedStart(date: string, slot: string): string {
  const minutes = slotMinutes(slot);
  const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
  const minute = String(minutes % 60).padStart(2, "0");
  return `${date}T${hour}:${minute}:00${OFFSET}`;
}

// An instant as Colombo's clock, in the design's form ("11.00", "9.30"). Anything that is not a time comes back as it was.
export function formatSlotTime(iso: string): string {
  const time = new Date(iso);
  if (Number.isNaN(time.getTime())) return iso;
  const parts = clockParts(time);
  return `${Number(parts.hour)}.${parts.minute}`;
}

// Whether a slot on a date can still be asked for. The API wants a time in the future, so a slot on today is closed once
// its minute has come.
export function isSlotOpen(date: string, slot: string, now: ColomboNow): boolean {
  if (date > now.date) return true;
  if (date < now.date) return false;
  return slotMinutes(slot) > now.minutes;
}

// When another day is chosen, the time that was chosen stays unless it has already passed on that day. Nothing chosen stays
// nothing, and while the page does not know today's date yet nothing is dropped.
export function keepSlot(date: string, slot: string, now: ColomboNow | null): boolean {
  return slot === "" || now === null || isSlotOpen(date, slot, now);
}

export type CalendarDay = {
  date: string;
  // The day of the month, as the design numbers its cells.
  day: number;
  // 0 for Monday to 6 for Sunday, the order the design's weekday headings use.
  weekday: number;
  past: boolean;
  // The first of a month, which is drawn with the month's name so a run of numbers across two months is not confusing.
  monthStart: boolean;
};

function parseDate(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function formatDateKey(utcMilliseconds: number): string {
  return new Date(utcMilliseconds).toISOString().slice(0, 10);
}

const DAY = 24 * 60 * 60 * 1000;

// The 28 days the form offers (four weeks, as the design draws), starting on the Monday of the week that today is in, so the
// weekday headings line up. Days before today are past and drawn greyed out, as in the design. This is plain calendar
// arithmetic on dates, so no time zone can move a day.
export function calendarDays(today: string, count = 28): CalendarDay[] {
  const todayMs = parseDate(today);
  const mondayBased = (new Date(todayMs).getUTCDay() + 6) % 7;
  const start = todayMs - mondayBased * DAY;

  return Array.from({ length: count }, (_, index) => {
    const ms = start + index * DAY;
    const date = formatDateKey(ms);
    const day = Number(date.slice(8, 10));
    return { date, day, weekday: index % 7, past: ms < todayMs, monthStart: day === 1 };
  });
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December",
];

// "November 2026", "November to December 2026" or "December 2026 to January 2027": what the grid covers.
export function monthCaption(days: { date: string }[]): string {
  const first = days[0].date;
  const last = days[days.length - 1].date;
  const label = (date: string) => ({ month: MONTH_NAMES[Number(date.slice(5, 7)) - 1], year: date.slice(0, 4) });
  const from = label(first);
  const to = label(last);

  if (from.month === to.month && from.year === to.year) return `${from.month} ${from.year}`;
  if (from.year === to.year) return `${from.month} to ${to.month} ${to.year}`;
  return `${from.month} ${from.year} to ${to.month} ${to.year}`;
}

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// "Wednesday 25 November 2026": the day in full, for a screen reader and for the line under the grid.
export function describeDay(date: string): string {
  const weekday = WEEKDAY_NAMES[new Date(parseDate(date)).getUTCDay()];
  return `${weekday} ${Number(date.slice(8, 10))} ${MONTH_NAMES[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
}

// An instant as Colombo's date ("2026-11-25") and 24 hour clock ("11:00"): the forms the browser's date and time inputs take.
// Something that is not a time gives an empty string, so the field is simply left empty.
export function colomboDate(iso: string): string {
  const time = new Date(iso);
  if (Number.isNaN(time.getTime())) return "";
  return colomboNow(time).date;
}

export function colomboClock(iso: string): string {
  const time = new Date(iso);
  if (Number.isNaN(time.getTime())) return "";
  const parts = clockParts(time);
  return `${parts.hour}:${parts.minute}`;
}

// The instant the API wants from what a date input and a time input hold, as Colombo's wall clock with its offset. null when
// either is missing or is not a real date or time, so nothing half-made is ever sent.
export function toStartInstant(date: string, time: string): string | null {
  const when = /^(\d{2}):(\d{2})$/.exec(time);
  if (!when || Number(when[1]) > 23 || Number(when[2]) > 59) return null;
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!day) return null;
  const [, year, month, dayOfMonth] = day;
  const real = new Date(Date.UTC(Number(year), Number(month) - 1, Number(dayOfMonth)));
  if (real.getUTCFullYear() !== Number(year) || real.getUTCMonth() !== Number(month) - 1 || real.getUTCDate() !== Number(dayOfMonth)) {
    return null;
  }
  return `${date}T${time}:00${OFFSET}`;
}

// "Tue 8 Dec": a day of the dashboard's lists and headings (the Overview's "Asked for" and "Today"), from a Colombo date
// ("2026-12-08"). It is worked out in UTC from the date itself, so the server's own time zone never moves it. en-US is asked for the
// parts because it always abbreviates September to "Sep" (en-GB says "Sept"), as the rest of the app's dates do.
export function shortDay(date: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).formatToParts(
    new Date(`${date}T12:00:00Z`),
  );
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")}`;
}
