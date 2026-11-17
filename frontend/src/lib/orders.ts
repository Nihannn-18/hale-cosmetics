import type { FulfilmentType } from "@/lib/quote";

// An order as the API answers (docs/02-api-design.md, section 5), after it is placed or looked up. Money is a string such
// as "2000.00": the pages show it and never add it up (rule R7).
export type OrderStatus = "PLACED" | "CONFIRMED" | "READY" | "DISPATCHED" | "COMPLETED" | "CANCELLED";
export type PaymentPreference = "CASH" | "BANK_TRANSFER";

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
  createdAt: string;
};

const STATUSES: readonly string[] = ["PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED", "CANCELLED"];

// A cheap check that an answer has the shape of an order, so a page never draws from something else.
export function looksLikeAnOrder(data: unknown): data is OrderResponse {
  if (typeof data !== "object" || data === null) return false;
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
    typeof order.createdAt === "string"
  );
}
