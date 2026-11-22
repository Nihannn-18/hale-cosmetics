import type { OrderResponse, OrderStatus } from "@/lib/orders";

// "Placed", "Confirmed" ...: the words the order lifecycle uses.
export function statusWord(status: OrderStatus): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

// How a status chip is coloured in the account list (Hale Public Screens): green for Confirmed and Completed, clay for
// Cancelled, plain outline for the rest.
export type StatusTone = "neutral" | "good" | "bad";

export function statusTone(status: OrderStatus): StatusTone {
  if (status === "CONFIRMED" || status === "COMPLETED") return "good";
  if (status === "CANCELLED") return "bad";
  return "neutral";
}

// One step of the stepper. "reached": the order has been there (and has a date). "pending": it has not got there yet.
// "cancelled": the order ended here.
export type TrackStep = { status: OrderStatus; label: string; at: string | null; state: "reached" | "pending" | "cancelled" };

// The steps the stepper draws. The design draws five (Placed, Confirmed, Ready, Dispatched, Completed), but the lifecycle
// is Ready for a collection order OR Dispatched for a delivery order, never both, so an order is only shown the steps it
// can pass. A cancelled order shows the steps it reached and then Cancelled: the steps it will never reach are dropped.
export function trackSteps(order: Pick<OrderResponse, "status" | "fulfilmentType" | "steps">): TrackStep[] {
  const middle: OrderStatus = order.fulfilmentType === "DELIVERY" ? "DISPATCHED" : "READY";
  const path: OrderStatus[] = ["PLACED", "CONFIRMED", middle, "COMPLETED"];

  const timeOf = (status: OrderStatus): string | null => order.steps.find((step) => step.status === status)?.at ?? null;
  const steps: TrackStep[] = path.map((status) => {
    const at = timeOf(status);
    return { status, label: statusWord(status), at, state: at === null ? "pending" : "reached" };
  });

  if (order.status !== "CANCELLED") return steps;
  return [
    ...steps.filter((step) => step.state === "reached"),
    { status: "CANCELLED", label: statusWord("CANCELLED"), at: timeOf("CANCELLED"), state: "cancelled" },
  ];
}

// Dates are shown in Colombo time whatever the time zone of the browser or the server, as "08 Nov" or "08 Nov 2026".
// en-US is asked for the parts because it always abbreviates September to "Sep" (en-GB says "Sept").
const COLOMBO = new Intl.DateTimeFormat("en-US", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Colombo" });

function dateParts(iso: string): { day: string; month: string; year: string } | null {
  const time = new Date(iso);
  if (Number.isNaN(time.getTime())) return null;
  const parts = COLOMBO.formatToParts(time);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { day: part("day"), month: part("month"), year: part("year") };
}

export function formatDay(iso: string): string {
  const parts = dateParts(iso);
  return parts ? `${parts.day} ${parts.month}` : "—";
}

export function formatDate(iso: string): string {
  const parts = dateParts(iso);
  return parts ? `${parts.day} ${parts.month} ${parts.year}` : "—";
}

// "14 November 2026": the day in words, in Colombo time, for a sentence ("We saw you on 14 November 2026 ...").
const COLOMBO_LONG = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Colombo" });

export function formatLongDate(iso: string): string {
  const time = new Date(iso);
  return Number.isNaN(time.getTime()) ? "—" : COLOMBO_LONG.format(time);
}
