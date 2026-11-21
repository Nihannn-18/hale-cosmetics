import type { FulfilmentType } from "@/lib/quote";

// An order as the API answers (docs/02-api-design.md, section 5), after it is placed or looked up. Money is a string such
// as "2000.00": the pages show it and never add it up (rule R7).
export type OrderStatus = "PLACED" | "CONFIRMED" | "READY" | "DISPATCHED" | "COMPLETED" | "CANCELLED";
export type PaymentPreference = "CASH" | "BANK_TRANSFER";

// One step of the order's journey: a status and when the order reached it (null until it has). The API sends all six, in
// lifecycle order. A collection order never reaches Dispatched and a delivery order never reaches Ready.
export type OrderStep = { status: OrderStatus; at: string | null };

export type OrderResponse = {
  orderNo: string;
  status: OrderStatus;
  fulfilmentType: FulfilmentType;
  paymentPreference: PaymentPreference;
  // As the API stores it: 94771234567. Show it with formatLocalPhone.
  customerPhone: string;
  // Only for delivery.
  deliveryAddress?: string;
  items: { productName: string; unitPrice: string; quantity: number; lineTotal: string }[];
  subtotal: string;
  deliveryFee: string;
  total: string;
  // Only for a bank transfer, and only once the owner has set the bank details up.
  bankTransferDetails?: { bank: string; accountName: string; accountNumber: string; note: string };
  steps: OrderStep[];
  createdAt: string;
};

// One row of the account's order history (GET /me/orders): enough for the list, without the lines. itemsSummary is the
// short line under the reference, already worded by the API ("Alpha Arbutin Serum ×2, SPF Cream").
export type OrderSummary = {
  orderNo: string;
  status: OrderStatus;
  fulfilmentType: FulfilmentType;
  itemsSummary: string;
  total: string;
  createdAt: string;
};

const STATUSES: readonly string[] = ["PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED", "CANCELLED"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStep(value: unknown): value is OrderStep {
  return (
    isRecord(value) &&
    typeof value.status === "string" &&
    STATUSES.includes(value.status) &&
    (value.at === null || typeof value.at === "string")
  );
}

// A cheap check that an answer has the shape of an order, so a page never draws from something else.
export function looksLikeAnOrder(data: unknown): data is OrderResponse {
  if (!isRecord(data)) return false;
  const order = data as Partial<OrderResponse>;
  return (
    typeof order.orderNo === "string" &&
    typeof order.status === "string" &&
    STATUSES.includes(order.status) &&
    (order.fulfilmentType === "DELIVERY" || order.fulfilmentType === "COLLECTION") &&
    (order.paymentPreference === "CASH" || order.paymentPreference === "BANK_TRANSFER") &&
    typeof order.customerPhone === "string" &&
    Array.isArray(order.items) &&
    typeof order.subtotal === "string" &&
    typeof order.deliveryFee === "string" &&
    typeof order.total === "string" &&
    Array.isArray(order.steps) &&
    order.steps.every(isStep) &&
    typeof order.createdAt === "string"
  );
}

export function looksLikeAnOrderSummary(data: unknown): data is OrderSummary {
  if (!isRecord(data)) return false;
  const row = data as Partial<OrderSummary>;
  return (
    typeof row.orderNo === "string" &&
    typeof row.status === "string" &&
    STATUSES.includes(row.status) &&
    (row.fulfilmentType === "DELIVERY" || row.fulfilmentType === "COLLECTION") &&
    typeof row.itemsSummary === "string" &&
    typeof row.total === "string" &&
    typeof row.createdAt === "string"
  );
}

// What an order reference looks like to the API (ORD-000123, in any case). Anything else is not asked about, so a made-up
// address cannot reach other paths on the API.
export function isOrderReference(value: string): boolean {
  return /^[A-Za-z0-9-]{1,40}$/.test(value);
}
