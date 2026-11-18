import type { Metadata } from "next";

import { CalendarMonth } from "@/components/calendar-month";
import { CalendarToolbar } from "@/components/calendar-toolbar";
import { CalendarWeek } from "@/components/calendar-week";
import { LoadError } from "@/components/load-error";
import { loadAdminCalendar } from "@/lib/admin-load";
import { colomboNow } from "@/lib/booking-time";
import { parseCalendarDate, parseCalendarView, viewDays, viewRange } from "@/lib/calendar";

export const metadata: Metadata = { title: "Calendar" };

// The owner's diary: the confirmed appointments of a week (the design's view), a day or a month (?view=day&date=2026-11-18).
// Only confirmed appointments are on it: a request is not a booking until the owner confirms it (rule R2), and the API sends no
// others. Today and every date are Colombo's, whatever zone the server is in.
export default async function CalendarPage({ searchParams }: PageProps<"/admin/calendar">) {
  const params = await searchParams;
  const today = colomboNow(new Date()).date;
  const view = parseCalendarView(params.view);
  const date = parseCalendarDate(params.date, today);
  const range = viewRange(view, date);
  const result = await loadAdminCalendar(range.from, range.to);
  const days = viewDays(view, date);

  return (
    <div>
      <CalendarToolbar view={view} date={date} today={today} />
      <div className="mt-[22px]">
        {result.status !== "ready" ? (
          <LoadError title="We could not load the calendar.">Check your connection and try again.</LoadError>
        ) : view === "month" ? (
          <CalendarMonth days={days} month={date.slice(0, 7)} entries={result.entries} today={today} />
        ) : (
          <CalendarWeek days={days} entries={result.entries} today={today} />
        )}
      </div>
    </div>
  );
}
