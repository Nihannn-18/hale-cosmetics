import type { OrderResponse, OrderStatus, OrderStep } from "@/lib/orders";

// Orders as the API sends them, for tests. Not used by any page.
export const ALL_STATUSES: OrderStatus[] = ["PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED", "CANCELLED"];

// The steps the way the API sends them: every status in lifecycle order, each with the time it was reached or null.
export function stepsReached(reached: Partial<Record<OrderStatus, string>>): OrderStep[] {
  return ALL_STATUSES.map((status) => ({ status, at: reached[status] ?? null }));
}

export function anOrder(overrides: Partial<OrderResponse> = {}): OrderResponse {
  return {
    orderNo: "ORD-000123",
    status: "PLACED",
    fulfilmentType: "DELIVERY",
    paymentPreference: "CASH",
    customerPhone: "94771234567",
    deliveryAddress: "12 Galle Road, Panadura",
    items: [{ productName: "Alpha Arbutin Serum", unitPrice: "2000.00", quantity: 2, lineTotal: "4000.00" }],
    subtotal: "4000.00",
    deliveryFee: "450.00",
    total: "4450.00",
    steps: stepsReached({ PLACED: "2026-11-20T04:35:00Z" }),
    createdAt: "2026-11-20T04:35:00Z",
    ...overrides,
  };
}
