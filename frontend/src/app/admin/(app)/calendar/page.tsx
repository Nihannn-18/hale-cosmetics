import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminLoadError } from "@/components/admin-load-error";
import { CalendarMonth } from "@/components/calendar-month";
import { CalendarSkeleton } from "@/components/calendar-skeleton";
import { CalendarLegend, CalendarToolbar } from "@/components/calendar-toolbar";
import { CalendarWeek } from "@/components/calendar-week";
import { loadAdminCalendar } from "@/lib/admin-load";
import { colomboNow } from "@/lib/booking-time";
import { parseCalendarDate, parseCalendarView, viewDays, viewRange, type CalendarView } from "@/lib/calendar";

export const metadata: Metadata = { title: "Calendar" };

async function CalendarData({ view, date, today }: { view: CalendarView; date: string; today: string }) {
  const range = viewRange(view, date);
  const result = await loadAdminCalendar(range.from, range.to);
  const days = viewDays(view, date);

  if (result.status !== "ready") {
    return (
      <div className="mt-4">
        <AdminLoadError title="We could not load the calendar">Nothing has been changed or lost. Appointments are safe; this page could not read them.</AdminLoadError>
      </div>
    );
  }
  return view === "month" ? (
    <CalendarMonth days={days} month={date.slice(0, 7)} entries={result.entries} today={today} />
  ) : (
    <CalendarWeek days={days} entries={result.entries} today={today} />
  );
}

// The owner's diary: the confirmed appointments of a week (the default), a day or a month (?view=day&date=2026-11-18). Only confirmed
// appointments are on it: a request is not a booking until the owner confirms it (rule R2), and the API sends no others. Today and every
// date are Colombo's, whatever zone the server is in. The toolbar and the key are drawn at once and the grid streams in under them, with the
// board's skeleton in its place meanwhile.
export default async function CalendarPage({ searchParams }: PageProps<"/admin/calendar">) {
  const params = await searchParams;
  const today = colomboNow(new Date()).date;
  const view = parseCalendarView(params.view);
  const date = parseCalendarDate(params.date, today);

  return (
    <div>
      <CalendarToolbar view={view} date={date} today={today} />
      <CalendarLegend />
      <Suspense key={`${view}-${date}`} fallback={<CalendarSkeleton />}>
        <CalendarData view={view} date={date} today={today} />
      </Suspense>
    </div>
  );
}
