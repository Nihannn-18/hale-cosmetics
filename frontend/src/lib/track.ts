import { describeFailure } from "@/lib/auth-messages";
import { getJson, type BrowserEnv } from "@/lib/browser-api";
import { isOrderReference, looksLikeAnOrder, type OrderResponse } from "@/lib/orders";
import { PHONE_MESSAGE, normalisePhone } from "@/lib/phone";

// Looking an order up on the Track page: GET /orders/{refNo}?phone= (docs/02-api-design.md, section 5). It needs the
// reference AND the phone, and the API answers every miss with the same 404 (no such order, another phone, an unreadable
// phone), so the page can never tell anyone which part was wrong.
export type LookupResult =
  | { status: "found"; order: OrderResponse }
  | { status: "notfound" }
  | { status: "error"; message: string };

const COULD_NOT_LOOK_UP = "We could not look that order up. Please try again.";

export async function lookupOrder(reference: string, phone: string, env?: BrowserEnv): Promise<LookupResult> {
  const result = await getJson<unknown>(`/orders/${encodeURIComponent(reference.trim())}`, { phone: phone.trim() }, env);

  if (result.ok) {
    return looksLikeAnOrder(result.data)
      ? { status: "found", order: result.data }
      : { status: "error", message: COULD_NOT_LOOK_UP };
  }
  if (result.status === 404) return { status: "notfound" };
  return { status: "error", message: describeFailure(result, []).formError ?? COULD_NOT_LOOK_UP };
}

export type TrackFieldErrors = { reference?: string; phone?: string };

// The longest an order reference can be (the column holds 20; this leaves room for spaces typed around it).
const MAX_REFERENCE_LENGTH = 40;

// What the page can point out before it sends anything. The API still has the last word.
export function checkTrackFields(reference: string, phone: string): TrackFieldErrors {
  const errors: TrackFieldErrors = {};

  const typedReference = reference.trim();
  if (typedReference === "") errors.reference = "Enter the reference number from your confirmation.";
  else if (typedReference.length > MAX_REFERENCE_LENGTH) {
    errors.reference = "That reference number is too long. Copy it from your confirmation.";
  }

  const typedPhone = phone.trim();
  if (typedPhone === "") errors.phone = "Enter the phone number you ordered with.";
  else if (normalisePhone(typedPhone) === null) errors.phone = PHONE_MESSAGE;

  return errors;
}

export type TrackSubmission = { kind: "invalid"; errors: TrackFieldErrors } | { kind: "searched"; result: LookupResult };

// What happens when the form is sent: a problem the page can point out stops it before any request, otherwise the order
// is looked up with exactly what was typed. The lookup is a parameter so a test can hand in its own.
export async function submitTrack(
  values: { reference: string; phone: string },
  lookup: (reference: string, phone: string) => Promise<LookupResult> = lookupOrder,
): Promise<TrackSubmission> {
  const errors = checkTrackFields(values.reference, values.phone);
  if (Object.keys(errors).length > 0) return { kind: "invalid", errors };
  return { kind: "searched", result: await lookup(values.reference, values.phone) };
}

// The reference in the address (/track?ref=ORD-000123), which the confirmation's "Track this order" button fills in so the
// person only has to type their phone. Only the reference may travel in an address, never the phone, and only if it looks
// like a reference.
export function referenceFromAddress(value: string | string[] | undefined): string {
  const first = Array.isArray(value) ? value[0] : value;
  return first !== undefined && isOrderReference(first) ? first : "";
}
