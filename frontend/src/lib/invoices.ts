import { colomboDate } from "@/lib/booking-time";
import { formatPurchaseDate } from "@/lib/inventory";
import { formatPrice } from "@/lib/money";
import { publicApiBaseUrl } from "@/lib/public-config";

// What the owner's invoice endpoints return (docs/02-api-design.md, section 12). Money is a string with two decimals, and
// every figure on the page is the API's own (rule R7): nothing here adds, subtracts or compares amounts.
export type InvoiceStatus = "UNPAID" | "PARTIALLY_PAID" | "PAID" | "VOID";
export type PaymentMethod = "CASH" | "BANK_TRANSFER";

// What the invoice was made from: an order or an appointment, with its id and its reference number.
export type InvoiceSource = { type: "ORDER" | "APPOINTMENT"; id: number; refNo: string };

// A row of the history: the design's columns and what is needed to open the invoice.
export type InvoiceRow = {
  id: number;
  invoiceNo: string;
  status: InvoiceStatus;
  // A plain date, "2026-11-08": Colombo's calendar day.
  issueDate: string;
  customerId: number;
  customerName: string;
  customerPhone: string;
  source: InvoiceSource;
  total: string;
  paid: string;
  balance: string;
};

export type InvoiceLine = { description: string; quantity: number; unitPrice: string; lineTotal: string };
export type InvoicePayment = { method: PaymentMethod; amount: string; paidOn: string; reference?: string };

// The whole invoice. `subtotal` is every line added up by the server, the delivery fee's line included; `balance` is what is
// still owed, and a void invoice owes nothing though its payments stay on the record.
export type Invoice = {
  id: number;
  invoiceNo: string;
  status: InvoiceStatus;
  issueDate: string;
  customer: { id: number; fullName: string; phone: string; email?: string };
  source: InvoiceSource;
  lines: InvoiceLine[];
  subtotal: string;
  discount: string;
  total: string;
  paid: string;
  balance: string;
  payments: InvoicePayment[];
  voidedReason?: string;
};

// A page of 20, like the orders. The API allows up to 100.
export const INVOICES_PAGE_SIZE = 20;

// The filter pills above the list, in the design's order.
export const INVOICE_FILTERS: { label: string; status: InvoiceStatus | undefined }[] = [
  { label: "All", status: undefined },
  { label: "Unpaid", status: "UNPAID" },
  { label: "Partially paid", status: "PARTIALLY_PAID" },
  { label: "Paid", status: "PAID" },
  { label: "Void", status: "VOID" },
];

const STATUS_WORDS: readonly string[] = ["UNPAID", "PARTIALLY_PAID", "PAID", "VOID"];

// ?status=PAID in the address: one of the API's four words exactly, or no filter at all. The first is taken when the address
// repeats it.
export function parseInvoiceStatus(value: string | string[] | undefined): InvoiceStatus | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  return first !== undefined && STATUS_WORDS.includes(first) ? (first as InvoiceStatus) : undefined;
}

// How much of a search the page sends on: more than this is cut, so an address cannot make the API read a page of text.
export const MAX_SEARCH = 100;

// ?q=Nethmi in the address: what was typed, trimmed, or nothing at all when there is nothing to look for.
export function parseInvoiceSearch(value: string | string[] | undefined): string | undefined {
  const first = (Array.isArray(value) ? value[0] : value)?.trim();
  return first ? first.slice(0, MAX_SEARCH) : undefined;
}

// The address of the list with a status, a search and a page (counted from 1). The first page is the address without a page.
export function invoicesHref(filters: { status?: InvoiceStatus; q?: string; page?: number }): string {
  const query = new URLSearchParams();
  if (filters.status) query.set("status", filters.status);
  if (filters.q) query.set("q", filters.q);
  if (filters.page !== undefined && filters.page > 1) query.set("page", String(filters.page));
  const text = query.toString();
  return text ? `/admin/invoices?${text}` : "/admin/invoices";
}

// An invoice's id from the address: digits only, no sign, no leading zero, small enough to be exact. Anything else cannot be an
// invoice, so the page can answer 404 without bothering the API.
export function parseInvoiceId(text: string): number | null {
  return /^[1-9]\d{0,14}$/.test(text) ? Number(text) : null;
}

export function invoiceStatusWord(status: InvoiceStatus): string {
  switch (status) {
    case "UNPAID":
      return "Unpaid";
    case "PARTIALLY_PAID":
      return "Partially paid";
    case "PAID":
      return "Paid";
    case "VOID":
      return "Void";
  }
}

// The design's chips: an invoice that is still owed is gold, a paid one is green, a void one is clay.
export type InvoiceTone = "pending" | "good" | "bad";

export function invoiceTone(status: InvoiceStatus): InvoiceTone {
  if (status === "PAID") return "good";
  if (status === "VOID") return "bad";
  return "pending";
}

// What the buttons on an invoice offer. The API decides what is allowed (and answers 409 when it is not); these only keep out
// what could never work: nothing is paid on a paid or void invoice, and a void one cannot be voided again.
export const canRecordPayment = (status: InvoiceStatus): boolean => status === "UNPAID" || status === "PARTIALLY_PAID";
export const canVoid = (status: InvoiceStatus): boolean => status !== "VOID";

const NOTHING = /^0+(\.0+)?$/;

// The Balance column: what is still owed, or a dash when nothing is, as the design writes it. The text is the API's and is
// only compared with zero as text, never turned into a number.
export function balanceText(invoice: { status: InvoiceStatus; balance: string }): string {
  return NOTHING.test(invoice.balance) ? "—" : formatPrice(invoice.balance);
}

// The Issued column: "08 Nov" as the design has it. An invoice of another year also says the year, so an old one is not mistaken
// for this year's; "this year" is Colombo's. A date that is not one is a dash.
export function formatIssuedDay(issueDate: string, now: Date): string {
  const full = formatPurchaseDate(issueDate);
  return issueDate.slice(0, 4) === colomboDate(now.toISOString()).slice(0, 4) ? full.slice(0, 6) : full;
}

export const formatIssuedDate = (issueDate: string): string => formatPurchaseDate(issueDate);

export function paymentMethodWord(method: PaymentMethod): string {
  return method === "CASH" ? "Cash" : "Bank transfer";
}

// A payment's name in the history: the way it was paid, and the bank's reference when it has one.
export function paymentTitle(payment: InvoicePayment): string {
  return payment.reference ? `${paymentMethodWord(payment.method)} · ${payment.reference}` : paymentMethodWord(payment.method);
}

// "Order ORD-000055" or "Booking BKG-2411-0062": what the invoice came from.
export function sourceWord(source: InvoiceSource): string {
  return `${source.type === "ORDER" ? "Order" : "Booking"} ${source.refNo}`;
}

// The invoice as the API's PDF. It is shown in the browser's own viewer, which has Download and Print, and the login cookie
// goes with the request.
export function pdfHref(id: number): string {
  return `${publicApiBaseUrl}/api/v1/admin/invoices/${id}/pdf`;
}
