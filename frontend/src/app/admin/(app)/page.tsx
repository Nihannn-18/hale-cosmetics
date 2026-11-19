import type { Metadata } from "next";

import { AdminOverview } from "@/components/admin-overview";
import { LoadError } from "@/components/load-error";
import { loadAdminCalendar, loadAdminLowStock, loadAdminResources, loadAdminSummary } from "@/lib/admin-load";
import { colomboNow } from "@/lib/booking-time";
import { viewRange } from "@/lib/calendar";
import { todayRows } from "@/lib/overview";

export const metadata: Metadata = { title: "Overview" };

// The owner's overview: the counts of what needs attention, today's confirmed appointments (the calendar for today in Colombo, with
// the names of their rooms and people) and the materials running low. Everything is asked for at once. If the counts cannot be
// loaded the page says so; if one of the two lists cannot be, only that list says so.
export default async function OverviewPage() {
  const today = colomboNow(new Date()).date;
  const range = viewRange("day", today);
  const [summary, calendar, resources, lowStock] = await Promise.all([
    loadAdminSummary(),
    loadAdminCalendar(range.from, range.to),
    loadAdminResources(),
    loadAdminLowStock(),
  ]);

  if (summary.status !== "ready") {
    return <LoadError title="We could not load the overview.">Check your connection and try again.</LoadError>;
  }

  return (
    <AdminOverview
      summary={summary.summary}
      today={calendar.status === "ready" ? todayRows(calendar.entries, resources.status === "ready" ? resources.resources : []) : null}
      lowStock={lowStock.status === "ready" ? lowStock.materials : null}
    />
  );
}
