import { looksLikeAnOrder, type OrderResponse } from "@/lib/orders";

// The part of sessionStorage this uses, so a test can hand in a stand-in.
export type OrderStorage = Pick<Storage, "getItem" | "setItem">;

export const LAST_ORDER_KEY = "hale-last-order-v1";

// The confirmation page shows the order that was just placed. It is kept in this tab's sessionStorage, which goes when the
// tab closes, and not in the address: a phone number and an address do not belong in a URL (or in a history, or a log).
export function saveLastOrder(order: OrderResponse, storage: OrderStorage | null): void {
  try {
    storage?.setItem(LAST_ORDER_KEY, JSON.stringify(order));
  } catch {
    // Not saved: the confirmation page then has nothing to show and sends the person back to the shop.
  }
}

export function readLastOrderText(storage: OrderStorage | null): string | null {
  try {
    return storage?.getItem(LAST_ORDER_KEY) ?? null;
  } catch {
    return null;
  }
}

// What was saved, or null if there is nothing or it is not an order. Never throws.
export function parseLastOrder(text: string | null): OrderResponse | null {
  if (!text) return null;
  try {
    const data: unknown = JSON.parse(text);
    return looksLikeAnOrder(data) ? data : null;
  } catch {
    return null;
  }
}

export type LastOrderView = { kind: "loading" } | { kind: "none" } | { kind: "order"; order: OrderResponse };

// What the confirmation page should do with what it read: undefined means it has not read storage yet (the server, and
// hydration), null or something that is not an order means there is nothing to confirm.
export function describeLastOrder(text: string | null | undefined): LastOrderView {
  if (text === undefined) return { kind: "loading" };
  const order = parseLastOrder(text);
  return order ? { kind: "order", order } : { kind: "none" };
}

export function browserSessionStorage(): OrderStorage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}
