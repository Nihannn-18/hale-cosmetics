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
  // clay is how the designs draw a move that says no.
  tone: "dark" | "clay";
  fields: DialogField[];
};

// The design's five dialogs, adapted to v1: the website sends the customer no message (CLAUDE.md), so nothing says the
// customer "is told" (the owner has Message on WhatsApp instead), and rescheduling is an action that keeps the appointment
// Confirmed, not a move to a Rescheduled status.
export const ACTION_DIALOGS: Record<AppointmentAction, ActionDialog> = {
  CONFIRM: {
    title: "Confirm this appointment",
    body: "Choose when it happens and who or what it uses. The website sends the customer no message: tell them with Message on WhatsApp.",
    confirmLabel: "Confirm appointment",
    tone: "dark",
    fields: ["when", "resource"],
  },
  REJECT: {
    title: "Reject this request",
    body: "Give a short reason. It is kept for you and is not shown to the customer: tell them with Message on WhatsApp.",
    confirmLabel: "Reject request",
    tone: "clay",
    fields: ["reason"],
  },
  RESCHEDULE: {
    title: "Reschedule",
    body: "Pick a new date and time. The appointment stays Confirmed at the new time.",
    confirmLabel: "Save new time",
    tone: "dark",
    fields: ["when", "resource"],
  },
  CANCEL: {
    title: "Cancel this appointment",
    body: "A reason is required and is kept on the record.",
    confirmLabel: "Cancel appointment",
    tone: "clay",
    fields: ["reason"],
  },
  COMPLETE: {
    title: "Mark as completed",
    body: "This closes the appointment.",
    confirmLabel: "Mark completed",
    tone: "dark",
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
