// A booking request as the API answers (docs/02-api-design.md, sections 7 and 8), after it is sent or looked up. It is
// only what the customer asked for until the owner confirms it (rule R2), which is why the page words it as "Requested"
// and "Awaiting confirmation" and never as "booked".
export type AppointmentType = "CONSULTATION" | "TREATMENT";

// The lifecycle's own words. Rescheduling is an action, not a status (CLAUDE.md), so there is no "Rescheduled".
export const APPOINTMENT_STATUSES = ["REQUESTED", "CONFIRMED", "COMPLETED", "REJECTED", "CANCELLED"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export type AppointmentResponse = {
  refNo: string;
  type: AppointmentType;
  status: AppointmentStatus;
  // Left out when there is no service.
  serviceName?: string;
  // Only what the customer would like. Show it with formatDate and formatSlotTime (Colombo time).
  requestedStart: string;
  // Present once the owner has confirmed (and gone again if it is cancelled).
  confirmedStart?: string;
  confirmedEnd?: string;
  // A plain sentence for the status, from the API: "Your request is pending. We will confirm it with you."
  message: string;
  createdAt: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

// A cheap check that an answer has the shape of an appointment, so a page never draws from something else.
export function looksLikeAnAppointment(data: unknown): data is AppointmentResponse {
  if (!isRecord(data)) return false;
  return (
    typeof data.refNo === "string" &&
    (data.type === "CONSULTATION" || data.type === "TREATMENT") &&
    typeof data.status === "string" &&
    (APPOINTMENT_STATUSES as readonly string[]).includes(data.status) &&
    typeof data.requestedStart === "string" &&
    typeof data.message === "string" &&
    typeof data.createdAt === "string" &&
    isOptionalString(data.serviceName) &&
    isOptionalString(data.confirmedStart) &&
    isOptionalString(data.confirmedEnd)
  );
}

// "Requested", "Confirmed" ...: the words the appointment lifecycle uses.
export function appointmentStatusWord(status: AppointmentStatus): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

// How a status chip is coloured in the designs: a gold outline for a request that is waiting, green for good news (Confirmed,
// Completed) and clay for bad (Rejected, Cancelled).
export type AppointmentTone = "pending" | "good" | "bad";

export function appointmentTone(status: AppointmentStatus): AppointmentTone {
  if (status === "CONFIRMED" || status === "COMPLETED") return "good";
  if (status === "REJECTED" || status === "CANCELLED") return "bad";
  return "pending";
}

// A booking reference starts with BKG- (BKG-000045) and an order's with ORD-. The Track page uses the start to know which
// to ask the API for; the API answers every miss the same way, so a wrong guess shows nothing it should not.
export function isBookingReference(value: string): boolean {
  return /^BKG-/i.test(value.trim());
}
