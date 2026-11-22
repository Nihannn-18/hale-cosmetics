import type { Metadata } from "next";

import { AdminLoadError } from "@/components/admin-load-error";
import { AdminOverview } from "@/components/admin-overview";
import { loadAdminAppointments, loadAdminCalendar, loadAdminLowStock, loadAdminResources, loadAdminSummary } from "@/lib/admin-load";
import { colomboNow } from "@/lib/booking-time";
import { viewRange } from "@/lib/calendar";
import { todayRows } from "@/lib/overview";

export const metadata: Metadata = { title: "Overview" };

// The owner's overview: the counts of what needs attention, the requests waiting for the owner, today's confirmed appointments (the
// calendar for today in Colombo, with the names of their rooms and people) and the materials running low. Everything is asked for at
// once. If the counts cannot be loaded the page says so; if one of the lists cannot be, only that list says so.
export default async function OverviewPage() {
  const today = colomboNow(new Date()).date;
  const range = viewRange("day", today);
  const [summary, requests, calendar, resources, lowStock] = await Promise.all([
    loadAdminSummary(),
    loadAdminAppointments("REQUESTED", undefined, 1),
    loadAdminCalendar(range.from, range.to),
    loadAdminResources(),
    loadAdminLowStock(),
  ]);

  if (summary.status !== "ready") return <AdminLoadError />;

  return (
    <AdminOverview
      summary={summary.summary}
      todayDate={today}
      waiting={requests.status === "ready" ? requests.appointments : null}
      today={calendar.status === "ready" ? todayRows(calendar.entries, resources.status === "ready" ? resources.resources : []) : null}
      lowStock={lowStock.status === "ready" ? lowStock.materials : null}
    />
  );
}
