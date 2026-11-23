import { type AdminResource } from "@/lib/admin-appointments";
import type { AppointmentStatus } from "@/lib/booking";
import { colomboDate, formatSlotTime, shortDay } from "@/lib/booking-time";
import { splitTitle, type CalendarEntry } from "@/lib/calendar";

// What GET /admin/summary returns (docs/02-api-design.md, section 14): the counts behind the overview's tiles, worked out by the
// database. Counts and one amount, nothing more: there is no profit or cost figure (rule R6).
export type Summary = {
  appointmentsAwaitingConfirmation: number;
  ordersAwaitingConfirmation: number;
  lowStockMaterials: number;
  unpaidInvoices: { count: number; amountOutstanding: string };
  todaysConfirmedAppointments: number;
};

// "Today — Tue 8 Dec": the heading of today's card, from today's Colombo date.
export function todayHeading(date: string): string {
  return `Today — ${shortDay(date)}`;
}

// "Tue 8 Dec, 10.30": the day and time a request asked for, in the Overview's table (Colombo time).
export function askedFor(requestedStart: string): string {
  return `${shortDay(colomboDate(requestedStart))}, ${formatSlotTime(requestedStart)}`;
}

export type TodayRow = { id: number; who: string; what: string; time: string; status: AppointmentStatus };

// Today's appointments as the design lists them: the customer, the service and where it is (the room or the person, when the
// resource is known), the time on Colombo's clock, and the status. The calendar sends only confirmed appointments, in the order
// they happen; the page keeps that order.
export function todayRows(entries: CalendarEntry[], resources: AdminResource[]): TodayRow[] {
  return entries.map((entry) => {
    const { who, what } = splitTitle(entry.title);
    const place = resources.find((resource) => resource.id === entry.resourceId)?.name;
    return { id: entry.id, who, what: [what, place].filter(Boolean).join(" · "), time: formatSlotTime(entry.start), status: entry.status };
  });
}
