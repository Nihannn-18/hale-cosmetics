import { appointmentsHref } from "@/lib/admin-appointments";
import { productsHref } from "@/lib/admin-catalogue";
import { ordersHref } from "@/lib/admin-orders";
import { colomboDate, formatSlotTime, shortDay } from "@/lib/booking-time";
import { invoicesHref } from "@/lib/invoices";
import { formatQuantity, stockHref, type RawMaterial } from "@/lib/inventory";
import { formatPrice } from "@/lib/money";

// What the owner's overview reads beyond the summary (docs/02-api-design.md, section 14b): what needs her now, what has been sold, what sold
// best, how busy the shop has been and where the orders stand. The API works every figure out; this file only types them, words them and
// lays them out. There is no profit or cost figure anywhere (rules R5 and R6), and no money is added up here (rule R7): a chart's height is
// only geometry, and every amount a person reads is the API's own text.

export type Group<T> = { count: number; items: T[] };

export type AppointmentRequest = { id: number; refNo: string; customerName: string; type: "CONSULTATION" | "TREATMENT"; serviceName: string | null; requestedStart: string; waitingSince: string };
export type NewOrder = { id: number; orderNo: string; customerName: string; total: string; fulfilment: "DELIVERY" | "COLLECTION"; placedAt: string };
export type PassedAppointment = { id: number; refNo: string; customerName: string; type: "CONSULTATION" | "TREATMENT"; serviceName: string | null; confirmedStart: string; confirmedEnd: string };
export type OrderInProgress = { id: number; orderNo: string; customerName: string; status: "READY" | "DISPATCHED"; fulfilment: "DELIVERY" | "COLLECTION"; total: string; since: string };
export type UnpaidInvoice = { id: number; invoiceNo: string; customerName: string; issueDate: string; total: string; balance: string; status: "UNPAID" | "PARTIALLY_PAID" };
export type NotInvoiced = { kind: "ORDER" | "APPOINTMENT"; id: number; reference: string; customerName: string; finishedAt: string };
export type LowMaterial = { id: number; name: string; unit: RawMaterial["unit"]; currentStock: string; lowStockThreshold: string };
export type OutOfStockProduct = { id: number; name: string };

export type Attention = {
  appointmentRequests: Group<AppointmentRequest>;
  ordersToConfirm: Group<NewOrder>;
  appointmentsToComplete: Group<PassedAppointment>;
  ordersInProgress: Group<OrderInProgress>;
  unpaidInvoices: { count: number; amountOutstanding: string; items: UnpaidInvoice[] };
  notInvoiced: Group<NotInvoiced>;
  lowMaterials: Group<LowMaterial>;
  outOfStockProducts: Group<OutOfStockProduct>;
};

export type SalesMonth = { month: string; products: string; treatments: string; total: string; received: string };
export type Sales = { year: number; months: SalesMonth[]; thisMonth: SalesMonth; lastMonth: SalesMonth };
export type BestSeller = { name: string; kind: "PRODUCT" | "TREATMENT"; quantity: number; amount: string };
export type BestSellers = { month: string; items: BestSeller[] };
export type ActivityWeek = { weekStart: string; orders: number; appointments: number };
export type Activity = { weeks: ActivityWeek[] };
export type OrderStatusCounts = { finishedDays: number; placed: number; confirmed: number; ready: number; dispatched: number; completed: number; cancelled: number };

// ---- the words of the day -----------------------------------------------------------------------------------------------------------

// "Good morning", "Good afternoon" or "Good evening", by the hour in Colombo (the minutes of the day, from colomboNow).
export function greeting(minutesOfDay: number): string {
  if (minutesOfDay < 12 * 60) return "Good morning";
  if (minutesOfDay < 17 * 60) return "Good afternoon";
  return "Good evening";
}

// "Monday 23 November 2026", from a Colombo date.
export function longDay(date: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).formatToParts(
    new Date(`${date}T12:00:00Z`),
  );
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")} ${part("year")}`;
}

// ---- how long something has waited --------------------------------------------------------------------------------------------------

const DAY = 24 * 60 * 60 * 1000;

// Whole Colombo days from the day something happened to today (0 for today). `since` is an instant or a date ("2026-11-20").
export function ageInDays(since: string, today: string): number {
  const day = since.length === 10 ? since : colomboDate(since);
  return Math.max(0, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / DAY));
}

// "today", "1 day", "5 days", "3 weeks": how long, in the words a person would use.
export function ageWords(days: number): string {
  if (days <= 0) return "today";
  if (days === 1) return "1 day";
  if (days < 14) return `${days} days`;
  return `${Math.floor(days / 7)} weeks`;
}

// How pressing a wait is: calm for a day or two, to watch for a few days, urgent after a week.
export type Urgency = "calm" | "watch" | "urgent";

export function urgency(days: number): Urgency {
  if (days >= 7) return "urgent";
  if (days >= 3) return "watch";
  return "calm";
}

// ---- what needs her now -------------------------------------------------------------------------------------------------------------

export type AttentionRow = {
  key: string;
  title: string;
  subtitle: string;
  // How long it has waited, in words, and how pressing that is. Absent where waiting is not the point (stock).
  age?: { words: string; urgency: Urgency };
  action: { label: string; href: string };
};

export type AttentionSection = {
  key: string;
  title: string;
  why: string;
  count: number;
  rows: AttentionRow[];
  // How many more there are than the rows shown, and where all of them are.
  more: { count: number; href: string };
  // Whether this kind of thing is money or stock rather than a customer waiting: the colour of its mark.
  tone: "amber" | "clay" | "fern";
};

function serviceOf(serviceName: string | null, type: "CONSULTATION" | "TREATMENT"): string {
  return serviceName ?? (type === "CONSULTATION" ? "Consultation" : "Treatment");
}

function rowsOf<T>(items: T[], make: (item: T) => AttentionRow): AttentionRow[] {
  return items.map(make);
}

// The eight groups as sections, the most pressing first: the customers waiting for an answer, then what is half done, then money, then stock.
// A group with nothing in it is not a section. `today` is today's Colombo date.
export function attentionSections(attention: Attention, today: string): AttentionSection[] {
  const sections: AttentionSection[] = [
    {
      key: "requests",
      title: "Appointment requests",
      why: "Customers are waiting for your answer. A request is not a booking until you confirm it.",
      count: attention.appointmentRequests.count,
      tone: "amber",
      more: { count: 0, href: appointmentsHref({ status: "REQUESTED" }) },
      rows: rowsOf(attention.appointmentRequests.items, (item) => {
        const days = ageInDays(item.waitingSince, today);
        return {
          key: `request-${item.id}`,
          title: `${item.customerName} · ${serviceOf(item.serviceName, item.type)}`,
          subtitle: `${item.refNo} · asked for ${shortDay(colomboDate(item.requestedStart))}, ${formatSlotTime(item.requestedStart)}`,
          age: { words: `sent ${ageWords(days)}${days > 0 ? " ago" : ""}`, urgency: urgency(days) },
          action: { label: "Review", href: `/admin/appointments/${item.id}` },
        };
      }),
    },
    {
      key: "orders",
      title: "New orders",
      why: "Placed and not yet confirmed.",
      count: attention.ordersToConfirm.count,
      tone: "amber",
      more: { count: 0, href: ordersHref({ status: "PLACED" }) },
      rows: rowsOf(attention.ordersToConfirm.items, (item) => {
        const days = ageInDays(item.placedAt, today);
        return {
          key: `order-${item.id}`,
          title: `${item.orderNo} · ${item.customerName}`,
          subtitle: `${formatPrice(item.total)} · ${item.fulfilment === "DELIVERY" ? "Delivery" : "Collection"}`,
          age: { words: `placed ${ageWords(days)}${days > 0 ? " ago" : ""}`, urgency: urgency(days) },
          action: { label: "Open", href: `/admin/orders/${item.id}` },
        };
      }),
    },
    {
      key: "finish",
      title: "Finish these appointments",
      why: "Their time has passed. Mark them completed, and record a consultation's outcome: it is what lets a customer request treatments.",
      count: attention.appointmentsToComplete.count,
      tone: "amber",
      more: { count: 0, href: appointmentsHref({ status: "CONFIRMED" }) },
      rows: rowsOf(attention.appointmentsToComplete.items, (item) => {
        const days = ageInDays(item.confirmedEnd, today);
        return {
          key: `finish-${item.id}`,
          title: `${item.customerName} · ${serviceOf(item.serviceName, item.type)}`,
          subtitle: `${item.refNo} · was ${shortDay(colomboDate(item.confirmedStart))}, ${formatSlotTime(item.confirmedStart)}`,
          age: { words: days > 0 ? `${ageWords(days)} ago` : "today", urgency: urgency(days) },
          action: { label: "Open", href: `/admin/appointments/${item.id}` },
        };
      }),
    },
    {
      key: "progress",
      title: "Orders not yet completed",
      why: "Ready for collection or dispatched. Mark them completed once the customer has them.",
      count: attention.ordersInProgress.count,
      tone: "fern",
      more: { count: 0, href: ordersHref({ status: "READY" }) },
      rows: rowsOf(attention.ordersInProgress.items, (item) => {
        const days = ageInDays(item.since, today);
        return {
          key: `progress-${item.id}`,
          title: `${item.orderNo} · ${item.customerName}`,
          subtitle: `${item.status === "READY" ? "Ready for collection" : "Dispatched"} · ${formatPrice(item.total)}`,
          age: { words: `${ageWords(days)}${days > 0 ? " ago" : ""}`, urgency: urgency(days) },
          action: { label: "Open", href: `/admin/orders/${item.id}` },
        };
      }),
    },
    {
      key: "unpaid",
      title: "Unpaid invoices",
      why: `Money still to collect: ${formatPrice(attention.unpaidInvoices.amountOutstanding)} in all.`,
      count: attention.unpaidInvoices.count,
      tone: "amber",
      more: { count: 0, href: invoicesHref({ status: "UNPAID" }) },
      rows: rowsOf(attention.unpaidInvoices.items, (item) => {
        const days = ageInDays(item.issueDate, today);
        return {
          key: `unpaid-${item.id}`,
          title: `${item.invoiceNo} · ${item.customerName}`,
          subtitle: `${formatPrice(item.balance)} still owed${item.status === "PARTIALLY_PAID" ? " (part paid)" : ""}`,
          age: { words: `raised ${ageWords(days)}${days > 0 ? " ago" : ""}`, urgency: urgency(days) },
          action: { label: "Record a payment", href: `/admin/invoices/${item.id}` },
        };
      }),
    },
    {
      key: "not-invoiced",
      title: "Finished but not invoiced",
      why: "No invoice yet, so these are not in your sales figures.",
      count: attention.notInvoiced.count,
      tone: "amber",
      more: { count: 0, href: "/admin/orders" },
      rows: rowsOf(attention.notInvoiced.items, (item) => {
        const days = ageInDays(item.finishedAt, today);
        return {
          key: `not-invoiced-${item.kind}-${item.id}`,
          title: `${item.reference} · ${item.customerName}`,
          subtitle: item.kind === "ORDER" ? "Order, completed" : "Appointment, completed",
          age: { words: `finished ${ageWords(days)}${days > 0 ? " ago" : ""}`, urgency: urgency(days) },
          action: { label: "Create an invoice", href: item.kind === "ORDER" ? `/admin/orders/${item.id}` : `/admin/appointments/${item.id}` },
        };
      }),
    },
    {
      key: "low",
      title: "Raw materials running low",
      why: "At or below the level you set.",
      count: attention.lowMaterials.count,
      tone: "clay",
      more: { count: 0, href: stockHref("materials") },
      rows: rowsOf(attention.lowMaterials.items, (item) => ({
        key: `low-${item.id}`,
        title: item.name,
        subtitle: `${formatQuantity(item.currentStock, item.unit)} left · min ${formatQuantity(item.lowStockThreshold, item.unit)}`,
        action: { label: "Record a purchase", href: stockHref("purchases") },
      })),
    },
    {
      key: "out-of-stock",
      title: "Out of stock but on the shop",
      why: "Customers can see these but cannot buy them.",
      count: attention.outOfStockProducts.count,
      tone: "clay",
      more: { count: 0, href: productsHref("out") },
      rows: rowsOf(attention.outOfStockProducts.items, (item) => ({
        key: `out-${item.id}`,
        title: item.name,
        subtitle: "Switch In stock back on, or hide it from the shop",
        action: { label: "Open", href: `/admin/products/${item.id}` },
      })),
    },
  ];

  return sections
    .filter((section) => section.count > 0)
    .map((section) => ({ ...section, more: { ...section.more, count: Math.max(0, section.count - section.rows.length) } }));
}

// How many things in all need her: the counts of every group, each thing once.
export function attentionTotal(attention: Attention): number {
  return (
    attention.appointmentRequests.count +
    attention.ordersToConfirm.count +
    attention.appointmentsToComplete.count +
    attention.ordersInProgress.count +
    attention.unpaidInvoices.count +
    attention.notInvoiced.count +
    attention.lowMaterials.count +
    attention.outOfStockProducts.count
  );
}

// The line under the greeting: how many things wait for her, or that nothing does.
export function attentionSentence(total: number): string {
  if (total === 0) return "You are all caught up. Nothing is waiting for you.";
  if (total === 1) return "One thing needs you.";
  return `${total} things need you.`;
}

// ---- money --------------------------------------------------------------------------------------------------------------------------

// A month key ("2026-11") as its short name ("Nov"), and as its full name ("November 2026").
export function monthShort(month: string): string {
  return new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));
}

export function monthLong(month: string): string {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));
}

// A money text as a number, for the geometry of a chart only. Nothing is ever added up from it (rule R7).
export function geometry(money: string): number {
  const value = Number(money);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

// How this month compares with last, as a whole percent, from two of the API's own figures. There is nothing to compare with when last
// month had none ("new"), and nothing to say when neither had any ("none").
export type Change = { kind: "up" | "down" | "same" | "new" | "none"; percent: number };

export function changeBetween(current: string, previous: string): Change {
  const now = geometry(current);
  const before = geometry(previous);
  if (before === 0) return now === 0 ? { kind: "none", percent: 0 } : { kind: "new", percent: 0 };
  const percent = Math.round(((now - before) / before) * 100);
  if (percent === 0) return { kind: "same", percent: 0 };
  return { kind: percent > 0 ? "up" : "down", percent: Math.abs(percent) };
}

export function changeWords(change: Change): string {
  if (change.kind === "up") return `Up ${change.percent}% on last month`;
  if (change.kind === "down") return `Down ${change.percent}% on last month`;
  if (change.kind === "same") return "The same as last month";
  if (change.kind === "new") return "Nothing sold last month";
  return "Nothing yet";
}

// ---- charts -------------------------------------------------------------------------------------------------------------------------

// A round number a little above the biggest value, so the axis ends on a figure a person can read: 1, 2, 2.5, 5 or 10 times a power of ten.
export function niceMax(biggest: number): number {
  if (biggest <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(biggest));
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (step * power >= biggest) return step * power;
  }
  return 10 * power;
}

// An axis figure in short words: 15000 is "15k", 2500000 is "2.5M", 800 is "800".
export function axisWords(value: number): string {
  if (value >= 1_000_000) return `${trim(value / 1_000_000)}M`;
  if (value >= 1_000) return `${trim(value / 1_000)}k`;
  return `${value}`;
}

function trim(value: number): string {
  return Number.isInteger(value) ? `${value}` : value.toFixed(1).replace(/\.0$/, "");
}

// "3 Nov": the Monday a week starts on, for an activity chart's label.
export function weekLabel(weekStart: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${weekStart}T12:00:00Z`));
}
