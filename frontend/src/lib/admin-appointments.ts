import { APPOINTMENT_STATUSES, type AppointmentStatus, type AppointmentType } from "@/lib/booking";
import { formatSlotTime } from "@/lib/booking-time";
import type { EligibilityReason } from "@/lib/eligibility";
import { formatDate, formatDay } from "@/lib/order-status";

// What the owner's appointment endpoints return (docs/02-api-design.md, section 8). The list has a row per appointment; the
// detail has everything the owner needs to decide, and `actions`, what the owner's buttons may do next.
export type AppointmentAction = "CONFIRM" | "REJECT" | "RESCHEDULE" | "CANCEL" | "COMPLETE";
export type ConsultationOutcome = "SUITABLE" | "NOT_SUITABLE" | "FOLLOW_UP";

export type AdminAppointmentRow = {
  id: number;
  refNo: string;
  type: AppointmentType;
  status: AppointmentStatus;
  serviceName?: string;
  customerName: string;
  customerPhone: string;
  requestedStart: string;
  confirmedStart?: string;
  createdAt: string;
};

export type AdminResource = { id: number; name: string; type: "STAFF" | "ROOM" };

// The owner's record of a consultation. The notes are the owner's alone: the API never sends them to a customer.
export type ConsultationRecord = {
  id: number;
  appointmentId: number;
  customerId: number;
  outcome: ConsultationOutcome;
  notes?: string;
  revoked: boolean;
  revokedReason?: string;
  createdAt: string;
};

export type AdminAppointment = {
  id: number;
  refNo: string;
  type: AppointmentType;
  status: AppointmentStatus;
  service?: { id: number; name: string; durationMinutes: number };
  customer: { id: number; fullName: string; phone: string; email: string };
  notes?: string;
  // The owner's reason for a rejection or a cancellation; never shown to the customer.
  decisionReason?: string;
  requestedStart: string;
  confirmedStart?: string;
  confirmedEnd?: string;
  resource?: AdminResource;
  // What the buttons may do from here, from one place in the API (AppointmentStatus.actions()).
  actions: AppointmentAction[];
  consultationRecord?: ConsultationRecord;
  // Whether this appointment's customer may request treatments (rule R1), as the customer's own page is told.
  eligibility: { eligible: boolean; reason: EligibilityReason | null; decidedAt?: string };
  // True only for a consultation that has happened (Confirmed or Completed) and has no outcome yet.
  canRecordOutcome: boolean;
  createdAt: string;
};

// A page of 20, like the orders. The API allows up to 100.
export const ADMIN_APPOINTMENTS_PAGE_SIZE = 20;

// The status pills above the list, in the design's order. There is no Rescheduled: rescheduling is an action, and the
// appointment stays Confirmed (CLAUDE.md).
export const APPOINTMENT_STATUS_FILTERS: { label: string; status: AppointmentStatus | undefined }[] = [
  { label: "All", status: undefined },
  { label: "Requested", status: "REQUESTED" },
  { label: "Confirmed", status: "CONFIRMED" },
  { label: "Completed", status: "COMPLETED" },
  { label: "Rejected", status: "REJECTED" },
  { label: "Cancelled", status: "CANCELLED" },
];

// The type pills on the right of them.
export const APPOINTMENT_TYPE_FILTERS: { label: string; type: AppointmentType | undefined }[] = [
  { label: "All type", type: undefined },
  { label: "Consultation", type: "CONSULTATION" },
  { label: "Treatment", type: "TREATMENT" },
];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

// ?status=REQUESTED in the address: one of the API's five words exactly, or no filter at all. The first is taken when the
// address repeats it.
export function parseAppointmentStatus(value: string | string[] | undefined): AppointmentStatus | undefined {
  const word = first(value);
  return word !== undefined && (APPOINTMENT_STATUSES as readonly string[]).includes(word) ? (word as AppointmentStatus) : undefined;
}

export function parseAppointmentType(value: string | string[] | undefined): AppointmentType | undefined {
  const word = first(value);
  return word === "CONSULTATION" || word === "TREATMENT" ? word : undefined;
}

// The address of the inbox with its filters and a page (counted from 1). The first page is the address without a page.
export function appointmentsHref(filters: { status?: AppointmentStatus; type?: AppointmentType; page?: number }): string {
  const query = new URLSearchParams();
  if (filters.status) query.set("status", filters.status);
  if (filters.type) query.set("type", filters.type);
  if (filters.page !== undefined && filters.page > 1) query.set("page", String(filters.page));
  const text = query.toString();
  return text ? `/admin/appointments?${text}` : "/admin/appointments";
}

// An appointment's id from the address: digits only, no sign, no leading zero, small enough to be exact. Anything else cannot
// be an appointment, so the page can answer 404 without bothering the API.
export function parseAppointmentId(text: string): number | null {
  return /^[1-9]\d{0,14}$/.test(text) ? Number(text) : null;
}

// The design draws the owner's buttons in this order. Which ones show is the API's decision (`actions`).
const ACTION_ORDER: AppointmentAction[] = ["CONFIRM", "RESCHEDULE", "COMPLETE", "REJECT", "CANCEL"];

export function orderedActions(actions: AppointmentAction[]): AppointmentAction[] {
  return ACTION_ORDER.filter((action) => actions.includes(action));
}

// The words of the buttons in "What you can do" (Admin-v2-Core).
const BUTTON_LABELS: Record<AppointmentAction, string> = {
  CONFIRM: "Confirm this appointment",
  RESCHEDULE: "Reschedule",
  COMPLETE: "Mark as completed",
  REJECT: "Reject this request",
  CANCEL: "Cancel this appointment",
};

export function actionButtonLabel(action: AppointmentAction): string {
  return BUTTON_LABELS[action];
}

// The first move of each status is the dark button (Confirm for a request, Reschedule for a confirmed appointment); every other is a white
// pill with a hairline (Admin-v2-Core). Clay is kept for the dialog's own button, where the move says no.
export function actionTone(action: AppointmentAction): "primary" | "plain" {
  return action === "CONFIRM" || action === "RESCHEDULE" ? "primary" : "plain";
}

// What stands where the buttons would be for an appointment that is finished: the board's words.
export function closedNote(status: AppointmentStatus): string {
  return `This appointment is ${status.toLowerCase()}. Nothing more can be done to it from here.`;
}

// The small print under the buttons. The board says the customer "is told"; the website sends no message in v1 (CLAUDE.md), so it points
// at Message on WhatsApp instead.
export function actionNote(status: AppointmentStatus): string {
  switch (status) {
    case "REQUESTED":
      return "Confirming makes this a booking. The website sends the customer nothing: tell them with Message on WhatsApp.";
    case "CONFIRMED":
      return "Rescheduling keeps the appointment Confirmed. The website sends the customer nothing: tell them with Message on WhatsApp.";
    default:
      return "The record stays here for your own reference.";
  }
}

const OUTCOME_LABELS: Record<ConsultationOutcome, string> = {
  SUITABLE: "Suitable",
  NOT_SUITABLE: "Not suitable",
  FOLLOW_UP: "Follow-up needed",
};

export function outcomeLabel(outcome: ConsultationOutcome): string {
  return OUTCOME_LABELS[outcome];
}

// Whether the customer may request treatments (rule R1), in the owner's words.
export function eligibilityText(eligibility: AdminAppointment["eligibility"]): string {
  if (eligibility.eligible) return "May request treatments";
  switch (eligibility.reason) {
    case "NOT_SUITABLE":
      return "Last outcome: not suitable";
    case "FOLLOW_UP_NEEDED":
      return "Last outcome: follow-up needed";
    case "REVOKED":
      return "Outcome revoked";
    default:
      return "No consultation outcome recorded yet";
  }
}

// "14 Nov, 11.00": what the customer asked for, as the design's inbox shows it (Colombo time).
export function requestedWhen(requestedStart: string): string {
  return `${formatDay(requestedStart)}, ${formatSlotTime(requestedStart)}`;
}

export type HistoryItem = { when: string | null; what: string };

// "09.12" and "14.12": the time of a log line has two digits for the hour, as the board writes it ("14 Nov 2026 09.12"), where a time asked for
// has none to spare ("9.00", as the inbox writes it).
export function clockStamp(iso: string): string {
  return formatSlotTime(iso).replace(/^(\d)\./, "0$1.");
}

// "14 Nov 2026, 09.12": when the request was sent, in the line under the reference.
export function sentWhen(iso: string): string {
  return `${formatDate(iso)}, ${clockStamp(iso)}`;
}

function stamp(iso: string): string {
  return `${formatDay(iso)} ${clockStamp(iso)}`;
}

// The design's History is an event log. v1 keeps none, so this lists what the appointment itself holds, in the order it
// happened, and gives a time only where the API gave one (when the request was made, when the outcome was recorded).
export function historyFor(appointment: AdminAppointment): HistoryItem[] {
  const items: HistoryItem[] = [
    {
      when: stamp(appointment.createdAt),
      what: `Requested by the customer for ${formatDate(appointment.requestedStart)}, ${formatSlotTime(appointment.requestedStart)}`,
    },
  ];

  if ((appointment.status === "CONFIRMED" || appointment.status === "COMPLETED") && appointment.confirmedStart) {
    const end = appointment.confirmedEnd ? ` to ${formatSlotTime(appointment.confirmedEnd)}` : "";
    const where = appointment.resource ? ` — ${appointment.resource.name}` : "";
    items.push({
      when: null,
      what: `Confirmed for ${formatDate(appointment.confirmedStart)}, ${formatSlotTime(appointment.confirmedStart)}${end}${where}`,
    });
  }

  const record = appointment.consultationRecord;
  if (record) {
    items.push({ when: stamp(record.createdAt), what: `Consultation outcome recorded — ${outcomeLabel(record.outcome)}` });
    if (record.revoked) {
      items.push({ when: null, what: `Outcome revoked${record.revokedReason ? ` — ${record.revokedReason}` : ""}` });
    }
  }

  if (appointment.status === "COMPLETED") items.push({ when: null, what: "Completed" });
  if (appointment.status === "REJECTED" || appointment.status === "CANCELLED") {
    const word = appointment.status === "REJECTED" ? "Rejected" : "Cancelled";
    items.push({ when: null, what: appointment.decisionReason ? `${word} — ${appointment.decisionReason}` : word });
  }
  return items;
}
