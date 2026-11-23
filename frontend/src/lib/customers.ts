import type { ConsultationRecord } from "@/lib/admin-appointments";
import type { AppointmentStatus, AppointmentType } from "@/lib/booking";
import type { EligibilityReason } from "@/lib/eligibility";
import { parseInvoiceSearch } from "@/lib/invoices";
import { formatDate } from "@/lib/order-status";
import type { OrderStatus } from "@/lib/orders";
import type { ChipTone } from "@/lib/status-chip";

// What the owner's customer endpoints return (docs/02-api-design.md, section 13). Money is a string with two decimals and every
// figure on the pages is the API's own (rule R7).

// May this customer request a treatment (rule R1), as a row of the list says it: the reason is left out when they may.
export type CustomerBrief = { eligible: boolean; reason?: EligibilityReason };

// A row of the directory: the design's columns (customer, phone, orders, bookings, consultation) and what is needed to open it.
export type CustomerRow = {
  id: number;
  fullName: string;
  // As stored, with the country code: 94771234567.
  phone: string;
  email?: string;
  // Whether the person registered. Nothing about the account itself is sent.
  hasAccount: boolean;
  orderCount: number;
  bookingCount: number;
  eligibility: CustomerBrief;
};

export type CustomerOrder = { id: number; orderNo: string; status: OrderStatus; total: string; createdAt: string };

export type CustomerBooking = {
  id: number;
  refNo: string;
  type: AppointmentType;
  status: AppointmentStatus;
  serviceName?: string;
  requestedStart: string;
  confirmedStart?: string;
  createdAt: string;
};

// The same answer as GET /admin/customers/{id}/eligibility: the record that decided it is left out when there is none.
export type CustomerEligibility = {
  customerId: number;
  eligible: boolean;
  reason: EligibilityReason | null;
  decidingRecord?: ConsultationRecord;
};

// One customer. The orders and the bookings are the newest fifty of each, and the counts say how many there are in all.
export type Customer = {
  id: number;
  fullName: string;
  phone: string;
  email?: string;
  address?: string;
  hasAccount: boolean;
  createdAt: string;
  eligibility: CustomerEligibility;
  orderCount: number;
  bookingCount: number;
  orders: CustomerOrder[];
  appointments: CustomerBooking[];
};

// A page of 20, like the other lists. The API allows up to 100.
export const CUSTOMERS_PAGE_SIZE = 20;

// ?q=Nethmi in the address: the same as the invoice search (trimmed, at most 100 characters, nothing when empty).
export const parseCustomerSearch = parseInvoiceSearch;

// The address of the list with a search and a page (counted from 1). The first page is the address without a page.
export function customersHref(filters: { q?: string; page?: number }): string {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.page !== undefined && filters.page > 1) query.set("page", String(filters.page));
  const text = query.toString();
  return text ? `/admin/customers?${text}` : "/admin/customers";
}

// A customer's id from the address: digits only, no sign, no leading zero, small enough to be exact. Anything else cannot be a
// customer, so the page can answer 404 without bothering the API.
export function parseCustomerId(text: string): number | null {
  return /^[1-9]\d{0,14}$/.test(text) ? Number(text) : null;
}

// The Consultation column and the customer's consultation chip (Admin-v2-Billing): the last outcome in the owner's words and the status chip's
// tones. Eligible is "Suitable" (the owner recorded a suitable outcome, R1); the API's other reasons are the other outcomes, and a customer with
// none is "None on record". A revoked outcome has no word on the board: it says so.
export function consultationChip(eligibility: CustomerBrief): { word: string; tone: ChipTone } {
  if (eligibility.eligible) return { word: "Suitable", tone: "done" };
  switch (eligibility.reason) {
    case "NOT_SUITABLE":
      return { word: "Not suitable", tone: "stopped" };
    case "FOLLOW_UP_NEEDED":
      return { word: "Follow-up needed", tone: "waiting" };
    case "REVOKED":
      return { word: "Outcome revoked", tone: "waiting" };
    default:
      return { word: "None on record", tone: "neutral" };
  }
}

// What the consultation on record means for the treatment pages (rule R1), in the owner's words (the "Consultation on record" card of
// Admin-v2-Billing). The board's "Open to them: Hydra Facial, Facials" is not drawn: the API opens or closes the treatment pages as a whole
// and sends no list of treatments, so the card says what the outcome does instead, as the outcome card on an appointment does.
export function consultationEffect(eligibility: CustomerBrief): string {
  if (eligibility.eligible) return "The treatment pages are open for this customer, and they can request a treatment.";
  switch (eligibility.reason) {
    case "NOT_SUITABLE":
      return "The treatment pages stay closed for this customer.";
    case "FOLLOW_UP_NEEDED":
      return "A new consultation is needed before the treatment pages open.";
    case "REVOKED":
      return "The outcome was revoked, so the treatment pages stay closed until a new suitable outcome is recorded.";
    default:
      return "No outcome has been recorded yet, so the treatment pages stay closed for this customer.";
  }
}

// "BKG-000031 · 14 Nov 2026": the consultation that decided it and the day the owner recorded the outcome (in Colombo). The reference is
// found among the bookings the page was sent (the newest fifty), so an older one gives the day alone. null when no record decided it.
export function consultationRecordLine(eligibility: CustomerEligibility, bookings: { id: number; refNo: string }[]): string | null {
  const record = eligibility.decidingRecord;
  if (!record) return null;
  const ref = bookings.find((booking) => booking.id === record.appointmentId)?.refNo;
  return [ref, formatDate(record.createdAt)].filter(Boolean).join(" · ");
}

// Above the directory: how many people there are, or how many match the search (the API's own total).
export function peopleLine(total: number, q: string | undefined): string {
  if (q) return `${total} ${total === 1 ? "person matches" : "people match"} \u201c${q}\u201d.`;
  return total === 1 ? "1 person has ordered or asked for an appointment." : `${total} people have ordered or asked for an appointment.`;
}

// Under the Appointments figure: how many wait for the owner's Confirm. Only said when every booking is in hand, because a count of the
// newest fifty could be short; nothing when none wait.
export function awaitingNote(bookings: { status: AppointmentStatus }[], total: number): string | null {
  if (bookings.length < total) return null;
  const waiting = bookings.filter((booking) => booking.status === "REQUESTED").length;
  return waiting === 0 ? null : `${waiting} awaiting confirmation`;
}

// Under a list that holds only the newest of many: "Showing the newest 50 of 55 orders." Nothing when all of them are shown.
export function historyNote(shown: number, total: number, noun: "orders" | "appointments"): string | null {
  return total > shown ? `Showing the newest ${shown} of ${total} ${noun}.` : null;
}

// A booking's name in the list: the service, or Consultation or Treatment when it has none.
export function bookingName(booking: { type: AppointmentType; serviceName?: string }): string {
  if (booking.serviceName) return booking.serviceName;
  return booking.type === "CONSULTATION" ? "Consultation" : "Treatment";
}
