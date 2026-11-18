import type { OrderResponse, OrderStatus, OrderStep, PaymentPreference } from "@/lib/orders";
import type { FulfilmentType } from "@/lib/quote";

// What the owner's order endpoints return (docs/02-api-design.md, section 6). The list has a row per order; the detail is
// the customer's order body plus the customer's contact details, the notes, and what the owner's buttons may do next.
export type AdminOrderRow = {
  id: number;
  orderNo: string;
  status: OrderStatus;
  fulfilmentType: FulfilmentType;
  paymentPreference: PaymentPreference;
  customerName: string;
  customerPhone: string;
  total: string;
  createdAt: string;
};

export type AdminOrder = {
  id: number;
  orderNo: string;
  status: OrderStatus;
  fulfilmentType: FulfilmentType;
  paymentPreference: PaymentPreference;
  customer: { id: number; fullName: string; phone: string; email: string };
  deliveryAddress?: string;
  notes?: string;
  items: OrderResponse["items"];
  subtotal: string;
  deliveryFee: string;
  total: string;
  steps: OrderStep[];
  // The moves the API allows from here: the buttons are built from this, so the rules live in one place.
  nextStatuses: OrderStatus[];
  createdAt: string;
};

// A page of 20, like the account's history. The API allows up to 100.
export const ADMIN_ORDERS_PAGE_SIZE = 20;

// The filter pills above the list, in the design's order.
export const ORDER_FILTERS: { label: string; status: OrderStatus | undefined }[] = [
  { label: "All", status: undefined },
  { label: "Placed", status: "PLACED" },
  { label: "Confirmed", status: "CONFIRMED" },
  { label: "Ready", status: "READY" },
  { label: "Dispatched", status: "DISPATCHED" },
  { label: "Completed", status: "COMPLETED" },
  { label: "Cancelled", status: "CANCELLED" },
];

const STATUS_WORDS: readonly string[] = ["PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED", "CANCELLED"];

// ?status=READY in the address: one of the API's six words exactly, or no filter at all. The first is taken when the
// address repeats it.
export function parseStatusFilter(value: string | string[] | undefined): OrderStatus | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  return first !== undefined && STATUS_WORDS.includes(first) ? (first as OrderStatus) : undefined;
}

// The address of the list with a filter and a page (counted from 1). The first page is the address without a page.
export function ordersHref(filters: { status?: OrderStatus; page?: number }): string {
  const query = new URLSearchParams();
  if (filters.status) query.set("status", filters.status);
  if (filters.page !== undefined && filters.page > 1) query.set("page", String(filters.page));
  const text = query.toString();
  return text ? `/admin/orders?${text}` : "/admin/orders";
}

// An order's id from the address: digits only, no sign, no leading zero, small enough to be exact. Anything else cannot be
// an order, so the page can answer 404 without bothering the API.
export function parseOrderId(text: string): number | null {
  return /^[1-9]\d{0,14}$/.test(text) ? Number(text) : null;
}

export function fulfilmentWord(type: FulfilmentType): string {
  return type === "DELIVERY" ? "Delivery" : "Collection";
}

export function paymentWord(payment: PaymentPreference): string {
  return payment === "BANK_TRANSFER" ? "Bank transfer" : "Cash";
}
