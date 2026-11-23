import type { PostResult } from "@/lib/browser-api";
import { sendJson } from "@/lib/browser-api";
import type { PaymentMethod } from "@/lib/invoices";
import { failed, isNothing, isRealDate, readNumber, type Dialog, type SaveResult } from "@/lib/stock-forms";

// The two forms on an invoice: record a payment and void the invoice. Each has a prepare function (what can be seen from the form
// alone: the API checks everything again, and decides about the balance and the status) and a send function (the owner's
// endpoints in docs/02-api-design.md, section 12).

// The board's two dialogs (Admin-v2-Billing), in its words.
export const PAYMENT_DIALOG: Dialog = {
  title: "Record a payment",
  body: "This is money you have already received. Recording it moves the invoice to Partially paid or Paid. The document itself is unchanged.",
  confirmLabel: "Record it",
};

export const VOID_DIALOG: Dialog = {
  title: "Void this invoice",
  body: "Use this for an invoice raised in error, or for an order that was cancelled. Recorded payments stay on the record.",
  confirmLabel: "Void it",
};

// The clay box under the void dialog's reason: voiding cannot be undone (R4: only owner-recorded payments change a status, and a void
// invoice takes none).
export const VOID_WARNING =
  "Voiding cannot be undone. The invoice stays in the list with a Void chip so the numbering has no gaps, and no payment can be recorded against it afterwards.";

// The amount as one types it: "7950.00" is "7950" and "1750.50" stays as it is. It works on the text, so nothing is rounded. A
// balance of nothing is an empty box.
export function plainAmount(amount: string): string {
  const trimmed = amount.replace(/\.00$/, "");
  return /^0+(\.0+)?$/.test(trimmed) ? "" : trimmed;
}

// What the page says once something has been saved, in the same words as the button.
export const DONE = { payment: "Payment recorded", void: "Invoice voided" } as const;

// --- record a payment ------------------------------------------------------------------------------------------------

export type PaymentForm = { amount: string; method: PaymentMethod | ""; date: string; reference: string };
export type PaymentField = "amount" | "method" | "paidOn" | "reference";
export type PaymentErrors = Partial<Record<PaymentField, string>>;
export type PaymentBody = { method: PaymentMethod; amount: string; paidOn: string; reference?: string };

// What the dialog opens with: the whole balance, as the design pre-fills it, paid in cash today. `today` is Colombo's date.
export function paymentStart(balance: string, today: string): PaymentForm {
  return { amount: plainAmount(balance), method: "CASH", date: today, reference: "" };
}

// Which problem belongs to which field of the form: the date's is the API's `paidOn`. Typing in a field clears its problem.
export const paymentErrorKey = (field: keyof PaymentForm): PaymentField => (field === "date" ? "paidOn" : field);

const MAX_REFERENCE = 100;

// `today` is Colombo's date: a payment cannot be dated after it (the API refuses it too). It may be dated before the invoice was
// issued, because a customer may pay first. Whether the amount is more than what is owed is the API's to say.
export function preparePayment(form: PaymentForm, today: string): { ok: true; body: PaymentBody } | { ok: false; errors: PaymentErrors } {
  const errors: PaymentErrors = {};

  let amount = "";
  if (form.amount.trim() === "") errors.amount = "Enter the amount.";
  else {
    const read = readNumber(form.amount, { signed: false, maxDecimals: 2, maxIntegerDigits: 10 });
    if (!read.ok) errors.amount = read.message;
    else if (isNothing(read.value)) errors.amount = "The amount must be more than nothing.";
    else amount = read.value;
  }

  if (form.method !== "CASH" && form.method !== "BANK_TRANSFER") errors.method = "Choose how it was paid.";

  if (!isRealDate(form.date)) errors.paidOn = "Choose the date.";
  else if (form.date > today) errors.paidOn = "A payment cannot be dated in the future.";

  const reference = form.reference.trim();
  if (reference.length > MAX_REFERENCE) errors.reference = `Use ${MAX_REFERENCE} characters or fewer.`;

  if (Object.keys(errors).length > 0 || form.method === "") return { ok: false, errors };
  return { ok: true, body: { method: form.method, amount, paidOn: form.date, ...(reference === "" ? {} : { reference }) } };
}

// --- void ------------------------------------------------------------------------------------------------------------

export type VoidForm = { reason: string };
export type VoidField = "reason";
export type VoidErrors = Partial<Record<VoidField, string>>;
export type VoidBody = { reason: string };

const MAX_REASON = 300;

export function prepareVoid(form: VoidForm): { ok: true; body: VoidBody } | { ok: false; errors: VoidErrors } {
  const reason = form.reason.trim();
  if (reason === "") return { ok: false, errors: { reason: "Say why the invoice is being voided." } };
  if (reason.length > MAX_REASON) return { ok: false, errors: { reason: `Use ${MAX_REASON} characters or fewer.` } };
  return { ok: true, body: { reason } };
}

// --- sending ---------------------------------------------------------------------------------------------------------

type Send = (method: "POST" | "PATCH", path: string, body: unknown) => Promise<PostResult<unknown>>;

const PAYMENT_FIELDS = ["amount", "method", "paidOn", "reference"] as const;
const VOID_FIELDS = ["reason"] as const;

// POST /admin/invoices/{id}/payments. The server locks the invoice, writes the payment and works the status out again in one
// transaction. A payment above what is owed is a 409 OVERPAYMENT whose words say how much is, and it belongs by the amount. A void
// invoice (409 INVALID_STATUS_TRANSITION) is no field's fault: it is said for the whole form. The request is a parameter so a test
// can hand in its own.
export async function sendPayment(invoiceId: number, body: PaymentBody, send: Send = sendJson): Promise<SaveResult<PaymentField>> {
  const result = await send("POST", `/admin/invoices/${invoiceId}/payments`, body);
  return result.ok ? { ok: true } : failed(result, PAYMENT_FIELDS, { OVERPAYMENT: "amount" });
}

// PATCH /admin/invoices/{id}/void. It cannot be undone. An invoice that is already void is a 409, said for the whole form.
export async function sendVoid(invoiceId: number, body: VoidBody, send: Send = sendJson): Promise<SaveResult<VoidField>> {
  const result = await send("PATCH", `/admin/invoices/${invoiceId}/void`, body);
  return result.ok ? { ok: true } : failed(result, VOID_FIELDS, {});
}
