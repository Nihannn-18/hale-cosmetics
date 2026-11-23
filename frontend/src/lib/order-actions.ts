import { describeFailure } from "@/lib/auth-messages";
import { sendJson, type PostResult } from "@/lib/browser-api";
import type { OrderStatus } from "@/lib/orders";

// The owner's buttons on an order. Which ones show is decided by the API (nextStatuses); this only words them.
const LABELS: Record<OrderStatus, string> = {
  PLACED: "Placed",
  CONFIRMED: "Confirm order",
  READY: "Mark ready",
  DISPATCHED: "Mark dispatched",
  COMPLETED: "Mark as completed",
  CANCELLED: "Cancel this order",
};

const DONE: Record<OrderStatus, string> = {
  PLACED: "Order placed",
  CONFIRMED: "Order confirmed",
  READY: "Order marked ready",
  DISPATCHED: "Order marked dispatched",
  COMPLETED: "Order marked completed",
  CANCELLED: "Order cancelled",
};

// The dialog that asks before an order is cancelled (Admin-v2-Core, "Cancel this order"). The board says the customer "is told", that stock goes back and
// that any invoice is voided; v1 sends no message, keeps no finished-goods stock and does not void an invoice for the owner, so none of that
// is said, and the board's reason box is not drawn because the API's status change takes no reason.
export const CANCEL_DIALOG = {
  title: "Cancel this order",
  body: "The order stays in the list, marked Cancelled. The website sends the customer no message: tell them with Message on WhatsApp.",
  confirmLabel: "Cancel the order",
  keepLabel: "Leave it",
  warn: "Cancelling cannot be undone.",
} as const;

// The small print under the buttons: what a move does, in v1's words (the board says the customer "is told").
export const ORDER_NOTE =
  "Moving an order forward changes what the customer sees when they track it. The website sends them nothing: tell them with Message on WhatsApp. Cancelling cannot be undone.";

// The move a list row's quick button makes: the first the API allows that is not Cancel (nextStatuses is the lifecycle's one place). It lives here and
// not in the button's file because the list is drawn on the server, which cannot call a function that sits in a "use client" file.
export function forwardMove(nextStatuses: OrderStatus[]): OrderStatus | undefined {
  return nextStatuses.find((status) => status !== "CANCELLED");
}

export function actionLabel(status: OrderStatus): string {
  return LABELS[status];
}

// What the page says once a move has worked, in the same words as the button.
export function doneMessage(status: OrderStatus): string {
  return DONE[status];
}

export type MoveResult =
  | { ok: true; status: OrderStatus }
  // sessionEnded: the login ran out (or is not the owner's), so the page should ask the server again, which sends them to sign in.
  | { ok: false; message: string; sessionEnded: boolean };

// PATCH /admin/orders/{id}/status. The API checks the move against the order's lifecycle and locks the order while it
// moves, so two owners clicking at once get one success and one 409 whose words are shown as they are.
// The request is a parameter so a test can hand in its own.
type Send = (method: "PATCH", path: string, body: unknown) => Promise<PostResult<unknown>>;

export async function moveOrder(id: number, status: OrderStatus, send: Send = sendJson): Promise<MoveResult> {
  const result = await send("PATCH", `/admin/orders/${id}/status`, { status });

  if (result.ok) return { ok: true, status };
  if (result.status === 401 || result.status === 403) {
    return { ok: false, message: "Your login has ended. Sign in again.", sessionEnded: true };
  }
  return { ok: false, message: describeFailure(result, []).formError ?? "We could not change the order. Try again.", sessionEnded: false };
}

// "Message on WhatsApp" (A18): the API sends no messages in v1, so the owner reaches the customer through a chat that is
// already started, built here from the phone as the API stores it (94771234567, the form wa.me wants). No link for
// anything else, because a wrong number would open a chat with a stranger. The greeting names what it is about (an order, an invoice, a
// booking); on a customer's own page there is no reference, so it only says hello.
export function whatsAppLink(phone: string, customerName: string, reference?: string, subject = "order"): string | null {
  if (!/^94\d{9}$/.test(phone)) return null;
  const first = customerName.trim().split(/\s+/)[0];
  const about = reference ? ` about your ${subject} ${reference}.` : ".";
  const greeting = first ? `Hello ${first}, this is HALE Cosmetics${about}` : `Hello, this is HALE Cosmetics${about}`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(greeting)}`;
}
