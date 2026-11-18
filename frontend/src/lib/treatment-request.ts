import type { AppointmentResponse } from "@/lib/booking";
import type { ColomboNow } from "@/lib/booking-time";
import { toRequestedStart } from "@/lib/booking-time";
import type { BrowserEnv } from "@/lib/browser-api";
import {
  checkConsultation,
  postBookingRequest,
  type ConsultationErrors,
  type RequestFailure,
  type RequestOutcome,
} from "@/lib/consultation";

// What the treatment request form holds: a date, a time and, if the customer likes, a few words. The customer is logged in,
// so no contact details are asked for and none are sent: the API uses the account's own.
export type TreatmentValues = { concern: string; date: string; slot: string };

// The same checks, and the same messages, as the consultation form's date, time and concern. The API checks again and, for
// a treatment, also enforces the consultation gate (rule R1).
export function checkTreatment(values: TreatmentValues, now?: () => ColomboNow): ConsultationErrors {
  return checkConsultation({ fullName: "", phone: "", email: "", ...values }, false, now);
}

// The body of POST /appointments/treatment. There is no contact detail, status, type, confirmed time or resource in it, and
// the API would ignore one (rule R2: a request is not a booking).
export type TreatmentRequest = { serviceId: number; requestedStart: string; notes?: string };

export function buildTreatmentRequest(values: TreatmentValues, serviceId: number): TreatmentRequest {
  const notes = values.concern.trim();
  return {
    serviceId,
    requestedStart: toRequestedStart(values.date, values.slot),
    ...(notes === "" ? {} : { notes }),
  };
}

export function requestTreatment(request: TreatmentRequest, env?: BrowserEnv): Promise<RequestOutcome> {
  return postBookingRequest(
    "/appointments/treatment",
    request,
    { loginEnded: "Your login has ended. Log in again to send your request.", showServiceProblem: true },
    env,
  );
}

// Everything the form does to the world, handed in so the order of events can be tested without a browser.
export type TreatmentEffects = {
  send: (request: TreatmentRequest) => Promise<RequestOutcome>;
  // Keep the request for the page that confirms it.
  saveBooking: (appointment: AppointmentResponse) => void;
  goToSent: () => void;
};

export type TreatmentSubmission =
  | { kind: "invalid"; errors: ConsultationErrors }
  | { kind: "refused"; failure: RequestFailure }
  | { kind: "sent" };

// What happens when the form is sent: a problem the page can point out stops it before any request; otherwise the request is
// sent, and only when the API receives it does the page keep it and move on. A refusal touches nothing.
export async function submitTreatment(
  values: TreatmentValues,
  serviceId: number,
  effects: TreatmentEffects,
  now?: () => ColomboNow,
): Promise<TreatmentSubmission> {
  const errors = checkTreatment(values, now);
  if (Object.keys(errors).length > 0) return { kind: "invalid", errors };

  const outcome = await effects.send(buildTreatmentRequest(values, serviceId));
  if (outcome.status === "failed") return { kind: "refused", failure: outcome };

  effects.saveBooking(outcome.appointment);
  effects.goToSent();
  return { kind: "sent" };
}
