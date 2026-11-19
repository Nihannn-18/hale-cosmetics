import type { ConsultationRecord } from "@/lib/admin-appointments";
import type { AppointmentStatus, AppointmentType } from "@/lib/booking";
import type { EligibilityReason } from "@/lib/eligibility";
import { parseInvoiceSearch } from "@/lib/invoices";
import { formatDate, formatDay } from "@/lib/order-status";
import type { OrderStatus } from "@/lib/orders";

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

export type ChipTone = "pending" | "good" | "bad";

// The Consultation column. The design has two chips, Eligible (green) and Consultation needed (gold). The API knows one more state
// that is not "needed": the last consultation found the customer not suitable, which has a word and the clay of its own.
export function consultationChip(eligibility: CustomerBrief): { word: string; tone: ChipTone } {
  if (eligibility.eligible) return { word: "Eligible", tone: "good" };
  if (eligibility.reason === "NOT_SUITABLE") return { word: "Not suitable", tone: "bad" };
  return { word: "Consultation needed", tone: "pending" };
}

// The line under a customer's name, as the design writes it: "Eligible — consultation 28 Oct 2026, suitable". The date is the day
// the owner recorded the outcome (in Colombo), and is left out when the record is not there.
export function eligibilityLine(eligibility: CustomerEligibility): string {
  const date = eligibility.decidingRecord ? formatDate(eligibility.decidingRecord.createdAt) : null;
  if (eligibility.eligible) return date ? `Eligible — consultation ${date}, suitable` : "Eligible";
  switch (eligibility.reason) {
    case "NOT_SUITABLE":
      return date ? `Not suitable — consultation ${date}` : "Not suitable";
    case "FOLLOW_UP_NEEDED":
      return date ? `Consultation needed — follow-up after ${date}` : "Consultation needed — follow-up needed";
    case "REVOKED":
      return date ? `Consultation needed — the outcome of ${date} was revoked` : "Consultation needed — the outcome was revoked";
    default:
      return "Consultation needed — none recorded yet";
  }
}

// Under a list that holds only the newest of many: "Showing the newest 50 of 55 orders." Nothing when all of them are shown.
export function historyNote(shown: number, total: number, noun: "orders" | "bookings"): string | null {
  return total > shown ? `Showing the newest ${shown} of ${total} ${noun}.` : null;
}

// A booking's name in the list: the service, or Consultation or Treatment when it has none.
export function bookingName(booking: { type: AppointmentType; serviceName?: string }): string {
  if (booking.serviceName) return booking.serviceName;
  return booking.type === "CONSULTATION" ? "Consultation" : "Treatment";
}

// The day a booking is for: the confirmed day once there is one, as the design writes it ("14 Nov").
export function bookingWhen(booking: { requestedStart: string; confirmedStart?: string }): string {
  return formatDay(booking.confirmedStart ?? booking.requestedStart);
}
