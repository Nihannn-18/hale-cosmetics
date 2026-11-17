import { describe, expect, it } from "vitest";

import {
  LAST_ORDER_KEY,
  describeLastOrder,
  parseLastOrder,
  readLastOrderText,
  saveLastOrder,
  type OrderStorage,
} from "@/lib/last-order";
import { stepsReached } from "@/lib/order-fixtures";
import type { OrderResponse } from "@/lib/orders";

const ORDER: OrderResponse = {
  orderNo: "ORD-000123",
  status: "PLACED",
  fulfilmentType: "DELIVERY",
  paymentPreference: "BANK_TRANSFER",
  customerPhone: "94771234567",
  deliveryAddress: "12 Galle Road, Panadura",
  items: [{ productName: "Alpha Arbutin Serum", unitPrice: "2000.00", quantity: 2, lineTotal: "4000.00" }],
  subtotal: "4000.00",
  deliveryFee: "450.00",
  total: "4450.00",
  bankTransferDetails: { bank: "Test Bank", accountName: "Hale", accountNumber: "000123", note: "Use ORD-000123 as the payment reference." },
  steps: stepsReached({ PLACED: "2026-11-20T04:35:00Z" }),
  createdAt: "2026-11-20T04:35:00Z",
};

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: OrderStorage & { data: Map<string, string> } = {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
  return storage;
}

// The confirmation page needs the order that was just placed. It is kept in the tab's sessionStorage (it goes when the tab
// closes), not in the address: a phone number and an address do not belong in a URL.
describe("the last placed order", () => {
  it("is saved and read back whole", () => {
    const storage = fakeStorage();

    saveLastOrder(ORDER, storage);

    expect(parseLastOrder(readLastOrderText(storage))).toEqual(ORDER);
  });

  it("is saved under one key, in this tab's session storage", () => {
    const storage = fakeStorage();

    saveLastOrder(ORDER, storage);

    expect([...storage.data.keys()]).toEqual([LAST_ORDER_KEY]);
  });

  it("is nothing when nothing was saved", () => {
    expect(readLastOrderText(fakeStorage())).toBeNull();
    expect(parseLastOrder(null)).toBeNull();
    expect(parseLastOrder("")).toBeNull();
  });

  it("is nothing, and never throws, when what was saved is damaged or not an order", () => {
    for (const bad of ["{", "[]", "null", "42", '{"orderNo":42}', '{"orderNo":"ORD-1"}', JSON.stringify({ ...ORDER, items: "x" }), JSON.stringify({ ...ORDER, total: 5 }), JSON.stringify({ ...ORDER, status: "SHIPPED" })]) {
      expect(parseLastOrder(bad), bad).toBeNull();
    }
  });

  it("does not crash when the browser will not give or take storage", () => {
    const blocked: OrderStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };

    expect(() => saveLastOrder(ORDER, blocked)).not.toThrow();
    expect(readLastOrderText(blocked)).toBeNull();
    expect(readLastOrderText(null)).toBeNull();
    expect(() => saveLastOrder(ORDER, null)).not.toThrow();
  });

  it("reads an order without an address or bank details", () => {
    const collection: OrderResponse = { ...ORDER, fulfilmentType: "COLLECTION", paymentPreference: "CASH" };
    delete collection.deliveryAddress;
    delete collection.bankTransferDetails;

    expect(parseLastOrder(JSON.stringify(collection))).toEqual(collection);
  });
});

// What the confirmation page does with what it read from session storage.
describe("describeLastOrder", () => {
  it("is loading while the page has not read storage yet (the server, and hydration)", () => {
    expect(describeLastOrder(undefined)).toEqual({ kind: "loading" });
  });

  it("shows the order when there is one", () => {
    expect(describeLastOrder(JSON.stringify(ORDER))).toEqual({ kind: "order", order: ORDER });
  });

  it("is nothing to show when nothing was saved, or what was saved is not an order, so the page sends the person to the shop", () => {
    expect(describeLastOrder(null)).toEqual({ kind: "none" });
    expect(describeLastOrder("")).toEqual({ kind: "none" });
    expect(describeLastOrder("{not json")).toEqual({ kind: "none" });
    expect(describeLastOrder('{"orderNo":"ORD-1"}')).toEqual({ kind: "none" });
  });
});
