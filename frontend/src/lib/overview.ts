import { appointmentsHref, type AdminResource } from "@/lib/admin-appointments";
import { ordersHref } from "@/lib/admin-orders";
import type { AppointmentStatus } from "@/lib/booking";
import { formatSlotTime } from "@/lib/booking-time";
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

// The colour of a tile's number in the design: gold for what waits on the owner, plain for new orders, clay for what is running
// low, and green for what is already settled.
export type TileTone = "gold" | "plain" | "clay" | "forest";

export type Tile = { key: string; label: string; count: number; note: string; tone: TileTone; href: string };

// The design's five tiles, in its order, each going to the page that has what it counts. The figures are the API's own (rule R7), and
// the amount outstanding is only formatted. The invoices tile goes to the whole list, because it counts Unpaid and Partially paid
// together and the list can show one status at a time.
export function attentionTiles(summary: Summary): Tile[] {
  return [
    {
      key: "requests",
      label: "Awaiting confirmation",
      count: summary.appointmentsAwaitingConfirmation,
      note: "Appointment requests",
      tone: "gold",
      href: appointmentsHref({ status: "REQUESTED" }),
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
      key: "stock",
      label: "Low stock",
      count: summary.lowStockMaterials,
      note: "Raw materials at or below minimum",
      tone: "clay",
      href: stockHref("low-stock"),
    },
    {
      key: "invoices",
      label: "Unpaid invoices",
      count: summary.unpaidInvoices.count,
      note: `${formatPrice(summary.unpaidInvoices.amountOutstanding)} outstanding`,
      tone: "gold",
      href: "/admin/invoices",
    },
    {
      key: "today",
      label: "Today's appointments",
      count: summary.todaysConfirmedAppointments,
      note: "Confirmed for today",
      tone: "forest",
      href: calendarHref({ view: "day" }),
    },
  ];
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
