import type { PostResult } from "@/lib/browser-api";
import { sendJson } from "@/lib/browser-api";
import type { AppointmentStatus } from "@/lib/booking";
import type { InvoiceRow } from "@/lib/invoices";
import type { OrderStatus } from "@/lib/orders";
import { failed, readNumber, type Dialog, type SaveResult } from "@/lib/stock-forms";

// Making an invoice from an order or an appointment (docs/02-api-design.md, section 12): who may be invoiced, how to find the
// invoice that is already there, and the small form that makes one.

// What an invoice is made from: an order or an appointment, by its id.
export type InvoiceSourceRef = { type: "ORDER" | "APPOINTMENT"; id: number };

export const CREATE_DIALOG: Dialog = {
  title: "Create an invoice",
  body: "This makes an invoice at the prices as they are now, so a later price change never alters it. It starts unpaid; you record the payment when it arrives.",
  confirmLabel: "Create it",
};

// What the page says once the invoice is made.
export const DONE = "Invoice created";

// What the button offers. The API decides (and answers 409 otherwise): an order may be invoiced in any status but Cancelled, an
// appointment only once it is Completed. These only keep the button off what could never work.
export function canCreateInvoice(source: { type: "ORDER"; status: OrderStatus } | { type: "APPOINTMENT"; status: AppointmentStatus }): boolean {
  return source.type === "ORDER" ? source.status !== "CANCELLED" : source.status === "COMPLETED";
}

// The live invoice made from this order or appointment, out of the invoices that matched its reference. A search by reference can
// also match another reference that contains it, so the invoice's own source is compared, never the text. A void invoice has
// freed its order or appointment for a replacement, so it does not count.
export function liveInvoiceOf(rows: InvoiceRow[], source: InvoiceSourceRef): InvoiceRow | null {
  return rows.find((row) => row.status !== "VOID" && row.source.type === source.type && row.source.id === source.id) ?? null;
}

// What the buttons on the page are given, from what the lookup of the order's or appointment's invoice found. If the lookup failed
// nothing is offered: with the invoice unknown, a second one must not be made (the API would refuse it, but the page should not
// invite it).
export function invoiceControl(
  found: { status: "ready"; invoice: InvoiceRow | null } | { status: "missing" | "error" },
  canCreate: boolean,
): { invoice: { id: number; invoiceNo: string; status: InvoiceRow["status"] } | null; canCreate: boolean } {
  if (found.status !== "ready") return { invoice: null, canCreate: false };
  return { invoice: found.invoice ? { id: found.invoice.id, invoiceNo: found.invoice.invoiceNo, status: found.invoice.status } : null, canCreate };
}

export type CreateForm = { discount: string };
export type CreateField = "discount";
export type CreateErrors = Partial<Record<CreateField, string>>;
export type CreateBody = { orderId: number; discount?: string } | { appointmentId: number; discount?: string };

// Only the source and a discount are sent: the lines, the prices, the totals and the number are the server's (rule R7). Whether a
// discount is too large (the whole subtotal or more) is the API's to say.
export function prepareCreate(form: CreateForm, source: InvoiceSourceRef): { ok: true; body: CreateBody } | { ok: false; errors: CreateErrors } {
  let discount: string | undefined;
  if (form.discount.trim() !== "") {
    const read = readNumber(form.discount, { signed: false, maxDecimals: 2, maxIntegerDigits: 10 });
    if (!read.ok) return { ok: false, errors: { discount: read.message } };
    discount = read.value;
  }
  const extra = discount === undefined ? {} : { discount };
  return { ok: true, body: source.type === "ORDER" ? { orderId: source.id, ...extra } : { appointmentId: source.id, ...extra } };
}

type Send = (method: "POST", path: string, body: unknown) => Promise<PostResult<unknown>>;

const CREATE_FIELDS = ["orderId", "appointmentId", "discount"] as const;

// POST /admin/invoices. A second live invoice is 409 INVOICE_EXISTS, whose words name the invoice that is there; an invoice for
// nothing is 409 NOTHING_TO_INVOICE; a cancelled order or an appointment not yet Completed is 409 INVALID_STATUS_TRANSITION. None
// of them is a field's fault, so each is said for the whole form. The request is a parameter so a test can hand in its own.
export async function sendCreate(body: CreateBody, send: Send = sendJson): Promise<SaveResult<CreateField>> {
  const result = await send("POST", "/admin/invoices", body);
  return result.ok ? { ok: true } : failed(result, CREATE_FIELDS, {});
}
