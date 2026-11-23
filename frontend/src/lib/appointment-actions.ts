import { describeFailure } from "@/lib/auth-messages";
import { toStartInstant } from "@/lib/booking-time";
import { sendJson, type PostResult } from "@/lib/browser-api";
import type { AppointmentAction } from "@/lib/admin-appointments";

// The owner's five moves on an appointment (docs/02-api-design.md, section 8). Which ones may be pressed is the API's
// decision (the appointment's `actions`); this words the dialogs and sends the move.
export type DialogField = "when" | "resource" | "reason";

export type ActionDialog = {
  title: string;
  body: string;
  confirmLabel: string;
  // The board's "Leave it" backs out of every dialog.
  keepLabel: string;
  // clay is how the designs draw a move that says no.
  tone: "dark" | "clay";
  // The round icon beside the title: a tick, a clock or a cross.
  icon: "tick" | "clock" | "cross";
  fields: DialogField[];
  // What a reason is for, over its box.
  reasonLabel?: string;
  // A warning in a clay box under the fields, for a move that cannot be undone.
  warn?: string;
};

// The board's five dialogs (Admin-v2-Core), adapted to v1: the website sends the customer no message (CLAUDE.md), so nothing says the
// customer "is told" (the owner has Message on WhatsApp instead), and rescheduling is an action that keeps the appointment Confirmed, not
// a move to a Rescheduled status. A confirmation also asks for who or what it uses (the board shows that only on Reschedule), because the
// clash check of rule R3 runs against that resource.
export const ACTION_DIALOGS: Record<AppointmentAction, ActionDialog> = {
  CONFIRM: {
    title: "Confirm this appointment",
    body: "This is the point at which a request becomes a booking. The website sends the customer no message: tell them with Message on WhatsApp.",
    confirmLabel: "Confirm it",
    keepLabel: "Leave it",
    tone: "dark",
    icon: "tick",
    fields: ["when", "resource"],
  },
  REJECT: {
    title: "Reject this request",
    body: "Nothing was booked, so nothing is being undone. The website sends the customer no message: tell them with Message on WhatsApp.",
    confirmLabel: "Reject it",
    keepLabel: "Leave it",
    tone: "clay",
    icon: "cross",
    fields: ["reason"],
    reasonLabel: "Why, for your own records",
    warn: "A rejected request cannot be reopened. The customer would have to send a new one.",
  },
  RESCHEDULE: {
    title: "Reschedule",
    body: "Pick a new day, time and staff or room. The status stays Confirmed and nothing is sent: tell the customer yourself with Message on WhatsApp.",
    confirmLabel: "Move it",
    keepLabel: "Leave it",
    tone: "dark",
    icon: "clock",
    fields: ["when", "resource"],
  },
  CANCEL: {
    title: "Cancel this appointment",
    body: "The customer can see the new status with their reference. The website sends no message: tell them with Message on WhatsApp, and call as well if the time is close.",
    confirmLabel: "Cancel it",
    keepLabel: "Leave it",
    tone: "clay",
    icon: "cross",
    fields: ["reason"],
    reasonLabel: "Why, for your own records (required)",
    warn: "Cancelling cannot be undone.",
  },
  COMPLETE: {
    title: "Mark as completed",
    body: "Use this once the appointment has happened. This closes it.",
    confirmLabel: "Mark it completed",
    keepLabel: "Leave it",
    tone: "dark",
    icon: "tick",
    fields: [],
  },
};

const DONE: Record<AppointmentAction, string> = {
  CONFIRM: "Appointment confirmed",
  REJECT: "Request rejected",
  RESCHEDULE: "Appointment rescheduled",
  CANCEL: "Appointment cancelled",
  COMPLETE: "Appointment marked completed",
};

// What the page says once a move has worked, in the same words as the button.
export function actionDoneMessage(action: AppointmentAction): string {
  return DONE[action];
}

export function actionPath(id: number, action: AppointmentAction): string {
  return `/admin/appointments/${id}/${action.toLowerCase()}`;
}

// What the dialog's fields hold: a date input, a time input, a select (its value is an id, or "" for none) and a reason.
export type ActionForm = { date: string; time: string; resourceId: string; reason: string };

export type ActionBody = { start?: string; resourceId?: number; reason?: string };
export type ActionField = "start" | "resourceId" | "reason";
export type ActionErrors = Partial<Record<ActionField, string>>;

const MAX_REASON = 500;

// Builds what is sent, or says what is missing. The API checks everything again, and the clash check runs inside its
// transaction (rule R3); this only points out what can be seen from the form. A confirmation or reschedule sends the time as
// Colombo's wall clock with its offset and, if one is chosen, the resource (otherwise the API uses the first staff member).
export function prepareAction(action: AppointmentAction, form: ActionForm): { ok: true; body: ActionBody } | { ok: false; errors: ActionErrors } {
  const fields = ACTION_DIALOGS[action].fields;

  if (fields.includes("when")) {
    const start = toStartInstant(form.date, form.time);
    if (start === null) return { ok: false, errors: { start: "Choose a date and a time." } };
    return { ok: true, body: { start, ...(form.resourceId === "" ? {} : { resourceId: Number(form.resourceId) }) } };
  }

  if (fields.includes("reason")) {
    const reason = form.reason.trim();
    if (reason === "") return { ok: false, errors: { reason: "Give a reason." } };
    if (reason.length > MAX_REASON) return { ok: false, errors: { reason: `Use ${MAX_REASON} characters or fewer.` } };
    return { ok: true, body: { reason } };
  }

  return { ok: true, body: {} };
}

export type ActionResult =
  | { ok: true }
  | {
      ok: false;
      // The API's own words, shown as they are.
      message: string;
      // True for the clash of rule R3: the time or resource is already taken, so the dialog shows its warning.
      clash: boolean;
      // The login ran out (or is not the owner's), so the page should ask the server again, which sends them to sign in.
      sessionEnded: boolean;
      fieldErrors: ActionErrors;
    };

type Send = (method: "POST", path: string, body: unknown) => Promise<PostResult<unknown>>;

// POST /admin/appointments/{id}/{action}. The API locks the appointment (and, for a time, its resource) while it moves, so two
// owners pressing at once get one success and one 409 whose words are shown as they are. The request is a parameter so a test
// can hand in its own.
export async function sendAppointmentAction(
  id: number,
  action: AppointmentAction,
  body: ActionBody,
  send: Send = sendJson,
): Promise<ActionResult> {
  const result = await send("POST", actionPath(id, action), body);
  if (result.ok) return { ok: true };

  if (result.status === 401 || result.status === 403) {
    return { ok: false, message: "Your login has ended. Sign in again.", clash: false, sessionEnded: true, fieldErrors: {} };
  }

  const failure = describeFailure(result, ["start", "resourceId", "reason"]);
  return {
    ok: false,
    message: result.error.message,
    clash: result.error.code === "APPOINTMENT_CLASH",
    sessionEnded: false,
    fieldErrors: failure.fieldErrors as ActionErrors,
  };
}
