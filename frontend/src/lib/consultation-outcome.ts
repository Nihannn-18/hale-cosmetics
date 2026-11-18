import type { ConsultationOutcome } from "@/lib/admin-appointments";
import { outcomeLabel } from "@/lib/admin-appointments";
import { sendJson, type PostResult } from "@/lib/browser-api";

// Recording the owner's decision after a consultation, and withdrawing it (docs/02-api-design.md, section 9). Rule R1: only a
// suitable outcome recorded here lets the customer request a treatment, and the API enforces that. The owner's notes stay
// with the owner: the API never sends them to a customer.
export const OUTCOME_CHOICES: { outcome: ConsultationOutcome; label: string }[] = (
  ["SUITABLE", "NOT_SUITABLE", "FOLLOW_UP"] as const
).map((outcome) => ({ outcome, label: outcomeLabel(outcome) }));

export type OutcomeErrors = { outcome?: string; notes?: string; reason?: string };

const MAX_NOTES = 4000;
const MAX_REASON = 500;

export function checkOutcome(outcome: ConsultationOutcome | null, notes: string): OutcomeErrors {
  if (outcome === null) return { outcome: "Choose an outcome." };
  return notes.trim().length > MAX_NOTES ? { notes: `Use ${MAX_NOTES} characters or fewer.` } : {};
}

export function checkRevoke(reason: string): OutcomeErrors {
  const text = reason.trim();
  if (text === "") return { reason: "Give a reason." };
  return text.length > MAX_REASON ? { reason: `Use ${MAX_REASON} characters or fewer.` } : {};
}

export type OutcomeResult =
  | { ok: true }
  // sessionEnded: the login ran out (or is not the owner's), so the page should ask the server again, which sends them to sign in.
  | { ok: false; message: string; sessionEnded: boolean; fieldErrors: OutcomeErrors };

function failed(result: Extract<PostResult<unknown>, { ok: false }>): OutcomeResult {
  if (result.status === 401 || result.status === 403) {
    return { ok: false, message: "Your login has ended. Sign in again.", sessionEnded: true, fieldErrors: {} };
  }
  const fieldErrors: OutcomeErrors = {};
  for (const problem of result.error.fieldErrors) {
    if ((problem.field === "notes" || problem.field === "reason") && !(problem.field in fieldErrors)) {
      fieldErrors[problem.field] = problem.message;
    }
  }
  return { ok: false, message: result.error.message, sessionEnded: false, fieldErrors };
}

// POST /admin/consultations. The API locks the appointment while the record is written, so two recordings at once give one
// record and one 409 whose words are shown as they are. The request is a parameter so a test can hand in its own.
export async function recordOutcome(
  appointmentId: number,
  outcome: ConsultationOutcome,
  notes: string,
  send: (method: "POST", path: string, body: unknown) => Promise<PostResult<unknown>> = sendJson,
): Promise<OutcomeResult> {
  const text = notes.trim();
  const result = await send("POST", "/admin/consultations", { appointmentId, outcome, ...(text === "" ? {} : { notes: text }) });
  return result.ok ? { ok: true } : failed(result);
}

// PATCH /admin/consultations/{id}/revoke: the record is kept, with the reason, and no longer counts for the gate.
export async function revokeOutcome(
  recordId: number,
  reason: string,
  send: (method: "PATCH", path: string, body: unknown) => Promise<PostResult<unknown>> = sendJson,
): Promise<OutcomeResult> {
  const result = await send("PATCH", `/admin/consultations/${recordId}/revoke`, { reason: reason.trim() });
  return result.ok ? { ok: true } : failed(result);
}

// What the page says once it has worked, as the design's toast does.
export function outcomeSavedMessage(outcome: ConsultationOutcome): string {
  return `Outcome saved — ${outcomeLabel(outcome)}`;
}

export const REVOKED_MESSAGE = "Eligibility revoked";
