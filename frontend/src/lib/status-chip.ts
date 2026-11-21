import type { InvoiceStatus } from "@/lib/invoices";
import type { AppointmentStatus } from "@/lib/booking";
import type { ConsultationOutcome } from "@/lib/admin-appointments";
import type { OrderStatus } from "@/lib/orders";

// The status chips of the v2 design (DS-v2-Components.dc.html, "Status badges"). Every chip on every screen draws from this one
// mapping: green for moving or done, amber for waiting, clay for stopped, grey for neutral. The words are the lifecycles of CLAUDE.md
// in sentence case and nothing else ("Awaiting confirmation" is only the Overview tile's heading, never a status). Colour is never the
// only signal: every chip carries its word.
export type ChipTone = "done" | "waiting" | "stopped" | "neutral";

// A tone's colour tokens (see --color-* in globals.css) and the classes that use them. Components never hard-code a colour, and the
// class strings are written out whole so Tailwind can find them.
export const CHIP_COLOURS: Record<ChipTone, { ink: string; tint: string; classes: string }> = {
  done: { ink: "green", tint: "green-tint", classes: "bg-green-tint text-green" },
  waiting: { ink: "amber", tint: "amber-tint", classes: "bg-amber-tint text-amber" },
  stopped: { ink: "clay", tint: "clay-tint", classes: "bg-clay-tint text-clay" },
  neutral: { ink: "ink-2", tint: "paper-3", classes: "bg-paper-3 text-ink-2" },
};

type Entry = { word: string; tone: ChipTone };

export type StatusKind = "order" | "appointment" | "invoice" | "consultation";

// The order of each group is the lifecycle's order.
export const STATUS_CHIPS: {
  order: Record<OrderStatus, Entry>;
  appointment: Record<AppointmentStatus, Entry>;
  invoice: Record<InvoiceStatus, Entry>;
  consultation: Record<ConsultationOutcome, Entry>;
} = {
  order: {
    PLACED: { word: "Placed", tone: "waiting" },
    CONFIRMED: { word: "Confirmed", tone: "done" },
    READY: { word: "Ready", tone: "done" },
    DISPATCHED: { word: "Dispatched", tone: "done" },
    COMPLETED: { word: "Completed", tone: "done" },
    CANCELLED: { word: "Cancelled", tone: "stopped" },
  },
  appointment: {
    REQUESTED: { word: "Requested", tone: "waiting" },
    CONFIRMED: { word: "Confirmed", tone: "done" },
    COMPLETED: { word: "Completed", tone: "done" },
    REJECTED: { word: "Rejected", tone: "stopped" },
    CANCELLED: { word: "Cancelled", tone: "stopped" },
  },
  invoice: {
    UNPAID: { word: "Unpaid", tone: "waiting" },
    PARTIALLY_PAID: { word: "Partially paid", tone: "waiting" },
    PAID: { word: "Paid", tone: "done" },
    VOID: { word: "Void", tone: "stopped" },
  },
  consultation: {
    SUITABLE: { word: "Suitable", tone: "done" },
    NOT_SUITABLE: { word: "Not suitable", tone: "stopped" },
    FOLLOW_UP: { word: "Follow-up needed", tone: "waiting" },
  },
};

type StatusOf<K extends StatusKind> = keyof (typeof STATUS_CHIPS)[K];

// The word and the tone of a status. A status this table does not know (a new one added in the API before the page) is a neutral chip
// with its own name in sentence case, so a chip is never blank.
export function statusChip<K extends StatusKind>(kind: K, status: StatusOf<K>): Entry {
  const entries = STATUS_CHIPS[kind] as Record<string, Entry>;
  const known = entries[status as string];
  if (known) return known;

  const spoken = String(status).toLowerCase().replaceAll("_", " ");
  return { word: spoken.charAt(0).toUpperCase() + spoken.slice(1), tone: "neutral" };
}
