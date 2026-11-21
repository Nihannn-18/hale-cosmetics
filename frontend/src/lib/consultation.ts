import { z } from "zod";

import { describeFailure } from "@/lib/auth-messages";
import { looksLikeAnAppointment, type AppointmentResponse } from "@/lib/booking";
import { TIME_SLOTS, colomboNow, isSlotOpen, toRequestedStart, type ColomboNow } from "@/lib/booking-time";
import { postJson, type BrowserEnv } from "@/lib/browser-api";
import { business } from "@/lib/business";
import { PHONE_MESSAGE, normalisePhone } from "@/lib/phone";

// What the consultation form holds and checks. The API checks everything again and its answer always wins; the messages
// here are checkout's own, so a mistake reads the same on every form. date is "2026-11-26" and slot one of TIME_SLOTS.
export type ConsultationValues = {
  fullName: string;
  phone: string;
  email: string;
  concern: string;
  date: string;
  slot: string;
};

export type ConsultationField = keyof ConsultationValues;

function isRealDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [year, month, day] = date.split("-").map(Number);
  const time = new Date(Date.UTC(year, month - 1, day));
  return time.getUTCFullYear() === year && time.getUTCMonth() === month - 1 && time.getUTCDate() === day;
}

// asGuest is false for a logged-in customer: the API uses their account's own details, so none are asked for or sent. now is
// read each time the form is checked (not when it is made), so a form left open past a slot's time notices.
export function consultationSchema({ asGuest, now = () => colomboNow(new Date()) }: { asGuest: boolean; now?: () => ColomboNow }) {
  return z
    .object({
      fullName: z.string().trim(),
      phone: z.string().trim(),
      email: z.string().trim(),
      concern: z.string().trim(),
      date: z.string(),
      slot: z.string(),
    })
    .superRefine((values, context) => {
      function problem(path: ConsultationField, message: string) {
        context.addIssue({ code: "custom", path: [path], message });
      }

      if (asGuest) {
        if (values.fullName === "") problem("fullName", "Enter your name.");
        else if (values.fullName.length > 150) problem("fullName", "Use 150 characters or fewer.");

        if (normalisePhone(values.phone) === null) problem("phone", PHONE_MESSAGE);

        if (!z.string().email().safeParse(values.email).success) problem("email", "Please enter a full email address.");
        else if (values.email.length > 255) problem("email", "Use 255 characters or fewer.");
      }

      if (values.concern.length > 1000) problem("concern", "Use 1000 characters or fewer.");

      const today = now();
      const dateOk = isRealDate(values.date) && values.date >= today.date;
      if (!dateOk) problem("date", "Choose a preferred date.");

      if (!(TIME_SLOTS as readonly string[]).includes(values.slot)) problem("slot", "Choose a preferred time.");
      else if (dateOk && !isSlotOpen(values.date, values.slot, today)) problem("slot", "Choose a time that has not passed.");
    });
}

// The body of POST /appointments/consultation. There is no service, status, type, confirmed time or resource in it, and the
// API would ignore one (rule R2: a request is not a booking). A logged-in customer sends no contact details, because the API
// uses their account's.
export type ConsultationRequest = {
  customer?: { fullName: string; phone: string; email: string };
  requestedStart: string;
  notes?: string;
};

export function buildConsultationRequest(values: ConsultationValues, asGuest: boolean): ConsultationRequest {
  const notes = values.concern.trim();
  return {
    ...(asGuest
      ? { customer: { fullName: values.fullName.trim(), phone: values.phone.trim(), email: values.email.trim() } }
      : {}),
    requestedStart: toRequestedStart(values.date, values.slot),
    ...(notes === "" ? {} : { notes }),
  };
}

export type RequestOutcome =
  | { status: "sent"; appointment: AppointmentResponse }
  | {
      status: "failed";
      // For the whole form. Absent when every problem belongs to a field.
      formError?: string;
      fieldErrors: Partial<Record<ConsultationField, string>>;
    };

export type RequestFailure = Extract<RequestOutcome, { status: "failed" }>;

// The API names the contact fields "customer.fullName" and so on, the concern "notes" and the time "requestedStart"; the form
// calls them fullName, phone, email, concern and (for a problem with the time) slot, which is where the message is shown.
const API_FIELDS: Record<string, ConsultationField> = {
  "customer.fullName": "fullName",
  "customer.phone": "phone",
  "customer.email": "email",
  notes: "concern",
  requestedStart: "slot",
};

// What a booking request needs beyond the shared handling: what to say when the login has ended (only a treatment request
// needs a login), and whether a problem with the service (`serviceId`) is shown on the form in the API's words.
export type PostOptions = { loginEnded?: string; showServiceProblem?: boolean };

// Sends a booking request (a consultation or a treatment) and turns the API's answer into a value for the form. Only an answer
// that really is an appointment counts as received.
export async function postBookingRequest(
  path: "/appointments/consultation" | "/appointments/treatment",
  request: unknown,
  options: PostOptions = {},
  env?: BrowserEnv,
): Promise<RequestOutcome> {
  const result = await postJson<unknown>(path, request, env);

  if (result.ok) {
    if (looksLikeAnAppointment(result.data)) return { status: "sent", appointment: result.data };
    return {
      status: "failed",
      formError: `We could not confirm your request. Please call us on ${business.phone} before sending it again.`,
      fieldErrors: {},
    };
  }

  if (result.status === 401 && options.loginEnded) {
    return { status: "failed", formError: options.loginEnded, fieldErrors: {} };
  }

  const failure = describeFailure(result, Object.keys(API_FIELDS));
  const fieldErrors: Partial<Record<ConsultationField, string>> = {};
  for (const [apiField, message] of Object.entries(failure.fieldErrors)) {
    fieldErrors[API_FIELDS[apiField]] = message;
  }
  const serviceProblem = options.showServiceProblem
    ? result.error.fieldErrors.find((problem) => problem.field === "serviceId")?.message
    : undefined;
  const formError = serviceProblem && failure.formError ? serviceProblem : failure.formError;
  return { status: "failed", ...(formError ? { formError } : {}), fieldErrors };
}

export function requestConsultation(request: ConsultationRequest, env?: BrowserEnv): Promise<RequestOutcome> {
  return postBookingRequest("/appointments/consultation", request, {}, env);
}

// Everything the form does to the world, handed in so the order of events can be tested without a browser.
export type ConsultationEffects = {
  send: (request: ConsultationRequest) => Promise<RequestOutcome>;
  // Keep the request for the page that confirms it.
  saveBooking: (appointment: AppointmentResponse) => void;
  goToSent: () => void;
};

// Sends the request the form describes. Only when the API says it is received does anything else happen: the request is kept
// for the confirmation and the person is sent on. A refusal touches nothing and is handed back, so the form can show why.
export async function completeConsultationRequest(
  values: ConsultationValues,
  asGuest: boolean,
  effects: ConsultationEffects,
): Promise<RequestFailure | null> {
  const outcome = await effects.send(buildConsultationRequest(values, asGuest));
  if (outcome.status === "failed") return outcome;

  effects.saveBooking(outcome.appointment);
  effects.goToSent();
  return null;
}

export type ConsultationErrors = Partial<Record<ConsultationField, string>>;

// The first problem of each field, keyed by the form's own field names. Empty when the request is complete.
export function checkConsultation(
  values: ConsultationValues,
  asGuest: boolean,
  now?: () => ColomboNow,
): ConsultationErrors {
  const result = consultationSchema({ asGuest, now }).safeParse(values);
  if (result.success) return {};
  const errors: ConsultationErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as ConsultationField;
    errors[field] ??= issue.message;
  }
  return errors;
}

export type ConsultationSubmission =
  | { kind: "invalid"; errors: ConsultationErrors }
  | { kind: "refused"; failure: RequestFailure }
  | { kind: "sent" };

// What happens when the form is sent: a problem the page can point out stops it before any request; otherwise the request is
// sent, and only when the API receives it does the page keep it and move on.
export async function submitConsultation(
  values: ConsultationValues,
  asGuest: boolean,
  effects: ConsultationEffects,
  now?: () => ColomboNow,
): Promise<ConsultationSubmission> {
  const errors = checkConsultation(values, asGuest, now);
  if (Object.keys(errors).length > 0) return { kind: "invalid", errors };

  const failure = await completeConsultationRequest(values, asGuest, effects);
  return failure === null ? { kind: "sent" } : { kind: "refused", failure };
}
