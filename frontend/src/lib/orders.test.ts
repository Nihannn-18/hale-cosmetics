import { describe, expect, it } from "vitest";

import { anOrder, stepsReached } from "@/lib/order-fixtures";
import { isOrderReference, looksLikeAnOrder, looksLikeAnOrderSummary } from "@/lib/orders";

// A cheap check that an answer has the shape of an order, so a page never draws from something else.
describe("looksLikeAnOrder", () => {
  it("accepts an order as the API sends it", () => {
    expect(looksLikeAnOrder(anOrder())).toBe(true);
  });

  it("accepts a collection order with no address, and a bank transfer with bank details", () => {
    const collection: Record<string, unknown> = { ...anOrder({ fulfilmentType: "COLLECTION" }) };
    delete collection.deliveryAddress;
    expect(collection).not.toHaveProperty("deliveryAddress");
    expect(looksLikeAnOrder(collection)).toBe(true);
    expect(
      looksLikeAnOrder(
        anOrder({
          paymentPreference: "BANK_TRANSFER",
          bankTransferDetails: { bank: "B", accountName: "N", accountNumber: "1", note: "Use ORD-000123." },
        }),
      ),
    ).toBe(true);
  });

  it.each([null, undefined, "text", 42, [], {}])("rejects %s", (value) => {
    expect(looksLikeAnOrder(value)).toBe(false);
  });

  it.each([
    "orderNo",
    "status",
    "fulfilmentType",
    "paymentPreference",
    "customerPhone",
    "items",
    "subtotal",
    "deliveryFee",
    "total",
    "steps",
    "createdAt",
  ])("rejects an order with no %s", (field) => {
    const order: Record<string, unknown> = { ...anOrder() };
    delete order[field];

    expect(looksLikeAnOrder(order)).toBe(false);
  });

  it("rejects a status, a fulfilment or a payment it does not know", () => {
    expect(looksLikeAnOrder({ ...anOrder(), status: "SHIPPED" })).toBe(false);
    expect(looksLikeAnOrder({ ...anOrder(), fulfilmentType: "POST" })).toBe(false);
    expect(looksLikeAnOrder({ ...anOrder(), paymentPreference: "CARD" })).toBe(false);
  });

  describe("steps", () => {
    it("must be a list", () => {
      expect(looksLikeAnOrder({ ...anOrder(), steps: "PLACED" })).toBe(false);
      expect(looksLikeAnOrder({ ...anOrder(), steps: {} })).toBe(false);
    });

    it("must each name a status the order can have", () => {
      expect(looksLikeAnOrder({ ...anOrder(), steps: [{ status: "SHIPPED", at: null }] })).toBe(false);
      expect(looksLikeAnOrder({ ...anOrder(), steps: [{ at: null }] })).toBe(false);
      expect(looksLikeAnOrder({ ...anOrder(), steps: ["PLACED"] })).toBe(false);
      expect(looksLikeAnOrder({ ...anOrder(), steps: [null] })).toBe(false);
    });

    it("must each have a time that is text or null, because the API always sends one or the other", () => {
      expect(looksLikeAnOrder({ ...anOrder(), steps: [{ status: "PLACED", at: 5 }] })).toBe(false);
      expect(looksLikeAnOrder({ ...anOrder(), steps: [{ status: "PLACED" }] })).toBe(false);
      expect(looksLikeAnOrder({ ...anOrder(), steps: [{ status: "PLACED", at: null }] })).toBe(true);
      expect(looksLikeAnOrder({ ...anOrder(), steps: stepsReached({ PLACED: "2026-11-20T04:35:00Z" }) })).toBe(true);
    });
  });
});

// One row of the account's order history.
describe("looksLikeAnOrderSummary", () => {
  const row = {
    orderNo: "ORD-000123",
    status: "PLACED",
    fulfilmentType: "DELIVERY",
    itemsSummary: "Alpha Arbutin Serum ×2, SPF Cream",
    total: "5750.00",
    createdAt: "2026-11-20T04:35:00Z",
  };

  it("accepts a row as the API sends it", () => {
    expect(looksLikeAnOrderSummary(row)).toBe(true);
  });

  it.each(["orderNo", "status", "fulfilmentType", "itemsSummary", "total", "createdAt"])("rejects a row with no %s", (field) => {
    const copy: Record<string, unknown> = { ...row };
    delete copy[field];

    expect(looksLikeAnOrderSummary(copy)).toBe(false);
  });

  it("rejects a status or fulfilment it does not know, and things that are not rows", () => {
    expect(looksLikeAnOrderSummary({ ...row, status: "SHIPPED" })).toBe(false);
    expect(looksLikeAnOrderSummary({ ...row, fulfilmentType: "POST" })).toBe(false);
    expect(looksLikeAnOrderSummary(null)).toBe(false);
    expect(looksLikeAnOrderSummary("text")).toBe(false);
  });
});

// What an order reference looks like to the API (ORD-000123, in any case).
describe("isOrderReference", () => {
  it("accepts a reference as the API makes them, in any case", () => {
    expect(isOrderReference("ORD-000123")).toBe(true);
    expect(isOrderReference("ord-000123")).toBe(true);
  });

  it("refuses anything with a slash, a dot, a space or a query, and anything empty or very long", () => {
    for (const bad of ["", "a/b", "..", "a b", "a?b", "a%2Fb", "ORD-000123/", "A".repeat(41)]) {
      expect(isOrderReference(bad), bad).toBe(false);
    }
    expect(isOrderReference("A".repeat(40))).toBe(true);
  });
});
