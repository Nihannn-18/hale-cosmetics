import { appointmentsHref, type AdminResource } from "@/lib/admin-appointments";
import { ordersHref } from "@/lib/admin-orders";
import type { AppointmentStatus } from "@/lib/booking";
import { colomboDate, formatSlotTime, shortDay } from "@/lib/booking-time";
import { calendarHref, splitTitle, type CalendarEntry } from "@/lib/calendar";
import { formatQuantity, stockHref, type RawMaterial } from "@/lib/inventory";
import { formatPrice } from "@/lib/money";

// What GET /admin/summary returns (docs/02-api-design.md, section 14): the counts behind the overview's tiles, worked out by the
// database. Counts and one amount, nothing more: there is no profit or cost figure (rule R6).
export type Summary = {
  appointmentsAwaitingConfirmation: number;
  ordersAwaitingConfirmation: number;
  lowStockMaterials: number;
  unpaidInvoices: { count: number; amountOutstanding: string };
  todaysConfirmedAppointments: number;
};

// The colour of a tile's number in the board: amber for what waits on the owner, clay for what is running low, plain for the rest.
export type TileTone = "amber" | "plain" | "clay";

export type Tile = { key: string; label: string; count: number; unit?: string; note: string; tone: TileTone; href: string };

// The board's five tiles, in its order, each going to the page that has what it counts. The figures are the API's own (rule R7), and
// the amount outstanding is only formatted. The invoices tile goes to the whole list, because it counts Unpaid and Partially paid
// together and the list can show one status at a time. The board's notes that need figures the summary does not carry ("Oldest sent 3
// days ago", "Next at 10.30", "2 are for collection") are not drawn, and "Orders to pack" is "New orders": the API counts the orders
// that are Placed and not yet confirmed, which is not the same as the orders waiting to be packed.
export function attentionTiles(summary: Summary): Tile[] {
  return [
    {
      key: "requests",
      label: "Awaiting confirmation",
      count: summary.appointmentsAwaitingConfirmation,
      note: "Appointment requests",
      tone: "amber",
      href: appointmentsHref({ status: "REQUESTED" }),
    },
    {
      key: "today",
      label: "Today",
      count: summary.todaysConfirmedAppointments,
      unit: summary.todaysConfirmedAppointments === 1 ? "appointment" : "appointments",
      note: "Confirmed for today",
      tone: "plain",
      href: calendarHref({ view: "day" }),
    },
    {
      key: "orders",
      label: "New orders",
      count: summary.ordersAwaitingConfirmation,
      note: "Placed, not yet confirmed",
      tone: "plain",
      href: ordersHref({ status: "PLACED" }),
    },
    {
      key: "invoices",
      label: "Unpaid invoices",
      count: summary.unpaidInvoices.count,
      note: `${formatPrice(summary.unpaidInvoices.amountOutstanding)} outstanding`,
      tone: "amber",
      href: "/admin/invoices",
    },
    {
      key: "stock",
      label: "Raw materials low",
      count: summary.lowStockMaterials,
      note: "Raw materials at or below minimum",
      tone: "clay",
      href: stockHref("materials"),
    },
  ];
}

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

// A low-stock row: how much is left and the minimum, in the material's own unit ("120 g left · min 200 g").
export function lowStockLine(material: Pick<RawMaterial, "currentStock" | "lowStockThreshold" | "unit">): string {
  return `${formatQuantity(material.currentStock, material.unit)} left · min ${formatQuantity(material.lowStockThreshold, material.unit)}`;
}
