import { describe, expect, it } from "vitest";

import {
  orderHistory,
  ADMIN_ORDERS_PAGE_SIZE,
  ORDER_FILTERS,
  fulfilmentWord,
  ordersHref,
  parseOrderId,
  parseOrderSearch,
  parseStatusFilter,
  paymentWord,
} from "@/lib/admin-orders";

// The filter pills above the owner's order list: All, then the six statuses, in the design's order.
describe("ORDER_FILTERS", () => {
  it("is All and the six statuses, in the design's order", () => {
    expect(ORDER_FILTERS.map((filter) => filter.label)).toEqual([
      "All",
      "Placed",
      "Confirmed",
      "Ready",
      "Dispatched",
      "Completed",
      "Cancelled",
    ]);
    expect(ORDER_FILTERS.map((filter) => filter.status)).toEqual([
      undefined,
      "PLACED",
      "CONFIRMED",
      "READY",
      "DISPATCHED",
      "COMPLETED",
      "CANCELLED",
    ]);
  });
});

// ?status=READY in the address is one of the API's six words, exactly, or it is no filter at all.
describe("parseStatusFilter", () => {
  it("reads each of the six words", () => {
    for (const status of ["PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED", "CANCELLED"]) {
      expect(parseStatusFilter(status)).toBe(status);
    }
  });

  it("is no filter when there is nothing, or something that is not one of the words", () => {
    for (const value of [undefined, "", "placed", "Placed", "SHIPPED", "ALL", " PLACED", "PLACED "]) {
      expect(parseStatusFilter(value), String(value)).toBeUndefined();
    }
  });

  it("takes the first when the address repeats it", () => {
    expect(parseStatusFilter(["READY", "PLACED"])).toBe("READY");
    expect(parseStatusFilter(["nonsense", "PLACED"])).toBeUndefined();
  });
});

describe("ordersHref", () => {
  it("is the list itself with no filter and no page", () => {
    expect(ordersHref({})).toBe("/admin/orders");
  });

  it("carries the status filter", () => {
    expect(ordersHref({ status: "PLACED" })).toBe("/admin/orders?status=PLACED");
  });

  it("carries a page after the first, counted from 1", () => {
    expect(ordersHref({ page: 2 })).toBe("/admin/orders?page=2");
    expect(ordersHref({ status: "READY", page: 3 })).toBe("/admin/orders?status=READY&page=3");
  });

  it("leaves the first page out, because it is the address without a page", () => {
    expect(ordersHref({ page: 1 })).toBe("/admin/orders");
    expect(ordersHref({ status: "READY", page: 1 })).toBe("/admin/orders?status=READY");
  });
});

describe("ADMIN_ORDERS_PAGE_SIZE", () => {
  it("is a page of 20, like the account's history", () => {
    expect(ADMIN_ORDERS_PAGE_SIZE).toBe(20);
  });
});

// The order's id from the address: digits only, no sign, no leading zero, small enough to be exact. Anything else cannot be
// an order, so the page can answer 404 without bothering the API.
describe("parseOrderId", () => {
  it("reads a whole number of 1 or more", () => {
    expect(parseOrderId("1")).toBe(1);
    expect(parseOrderId("42")).toBe(42);
    expect(parseOrderId("999999999999999")).toBe(999999999999999);
  });

  it("refuses anything else", () => {
    for (const bad of ["", "0", "012", "-1", "+1", "1.5", "1e3", "abc", " 1", "1 ", "9999999999999999", "ORD-000001"]) {
      expect(parseOrderId(bad), bad).toBeNull();
    }
  });
});

describe("fulfilmentWord and paymentWord", () => {
  it("say how an order goes and how it is paid, as the design's line does", () => {
    expect(fulfilmentWord("DELIVERY")).toBe("Delivery");
    expect(fulfilmentWord("COLLECTION")).toBe("Collection");
    expect(paymentWord("CASH")).toBe("Cash");
    expect(paymentWord("BANK_TRANSFER")).toBe("Bank transfer");
  });
});

describe("orderHistory", () => {
  it("lists the steps that have a time, earliest first, each with the day, the year and the time in Colombo", () => {
    const history = orderHistory([
      { status: "PLACED", at: "2026-11-08T08:56:00Z" },
      { status: "CONFIRMED", at: "2026-11-09T04:32:00Z" },
      { status: "READY", at: null },
      { status: "DISPATCHED", at: "2026-11-11T11:10:00Z" },
      { status: "COMPLETED", at: null },
      { status: "CANCELLED", at: null },
    ]);

    expect(history).toEqual([
      { when: "08 Nov 2026 14.26", what: "Order placed through the shop." },
      { when: "09 Nov 2026 10.02", what: "Confirmed." },
      { when: "11 Nov 2026 16.40", what: "Marked dispatched." },
    ]);
  });

  it("puts the steps in the order they happened, whatever order the API listed them in", () => {
    const history = orderHistory([
      { status: "CONFIRMED", at: "2026-11-09T04:32:00Z" },
      { status: "PLACED", at: "2026-11-08T08:56:00Z" },
    ]);

    expect(history.map((item) => item.what)).toEqual(["Order placed through the shop.", "Confirmed."]);
  });

  it("words each kind of step, and does not name who did it (the order does not record that)", () => {
    const all = orderHistory([
      { status: "PLACED", at: "2026-11-01T04:00:00Z" },
      { status: "CONFIRMED", at: "2026-11-02T04:00:00Z" },
      { status: "READY", at: "2026-11-03T04:00:00Z" },
      { status: "COMPLETED", at: "2026-11-04T04:00:00Z" },
      { status: "CANCELLED", at: "2026-11-05T04:00:00Z" },
    ]).map((item) => item.what);

    expect(all).toEqual(["Order placed through the shop.", "Confirmed.", "Marked ready for collection.", "Marked completed.", "Cancelled."]);
    for (const what of all) expect(what).not.toMatch(/ by /);
  });

  it("has nothing for an order with no steps", () => {
    expect(orderHistory([])).toEqual([]);
  });
});

describe("parseOrderSearch", () => {
  it("takes what was typed, trimmed, and nothing when there is nothing to look for", () => {
    expect(parseOrderSearch("  Nethmi ")).toBe("Nethmi");
    expect(parseOrderSearch("")).toBeUndefined();
    expect(parseOrderSearch("   ")).toBeUndefined();
    expect(parseOrderSearch(undefined)).toBeUndefined();
  });

  it("takes the first when the address repeats it, and cuts one that is far too long", () => {
    expect(parseOrderSearch(["a", "b"])).toBe("a");
    expect(parseOrderSearch("x".repeat(500))).toHaveLength(100);
  });
});

describe("ordersHref with a search", () => {
  it("adds the search after the status and before the page", () => {
    expect(ordersHref({ q: "Nethmi" })).toBe("/admin/orders?q=Nethmi");
    expect(ordersHref({ status: "READY", q: "Nethmi", page: 3 })).toBe("/admin/orders?status=READY&q=Nethmi&page=3");
    expect(ordersHref({ q: "077 1234" })).toBe("/admin/orders?q=077+1234");
  });

  it("leaves it out when there is none", () => {
    expect(ordersHref({ status: "READY" })).toBe("/admin/orders?status=READY");
    expect(ordersHref({})).toBe("/admin/orders");
  });
});
