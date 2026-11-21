import { describe, expect, it } from "vitest";

import type { Quote, QuoteResult } from "@/lib/quote";
import { deriveQuoteState } from "@/lib/use-quote";

const QUOTE: Quote = {
  fulfilmentType: "COLLECTION",
  items: [],
  subtotal: "4000.00",
  deliveryFee: "0.00",
  total: "4000.00",
  canOrder: true,
};
const ITEMS = '[{"productId":4,"quantity":2}]';
const READY: QuoteResult = { status: "ready", quote: QUOTE };

// A cart page asks the API for its prices whenever the cart changes. These are the rules for what the page shows meanwhile.
describe("deriveQuoteState", () => {
  it("is empty when the cart has nothing in it, and asks nothing", () => {
    expect(deriveQuoteState("[]", "k1", null, null)).toEqual({ status: "empty" });
    expect(deriveQuoteState("[]", "k1", { key: "k1", result: READY }, QUOTE)).toEqual({ status: "empty" });
  });

  it("is loading, with nothing to show yet, before the first answer", () => {
    expect(deriveQuoteState(ITEMS, "k1", null, null)).toEqual({ status: "loading", previous: null });
  });

  it("is ready when the answer is for this very cart", () => {
    expect(deriveQuoteState(ITEMS, "k1", { key: "k1", result: READY }, QUOTE)).toEqual({ status: "ready", quote: QUOTE });
  });

  it("is loading, and keeps the last quote to show dimmed, when the cart changed after that answer", () => {
    expect(deriveQuoteState(ITEMS, "k2", { key: "k1", result: READY }, QUOTE)).toEqual({ status: "loading", previous: QUOTE });
  });

  it("is an error, with its words, when the answer for this cart was a failure", () => {
    const failed: QuoteResult = { status: "error", message: "We could not reach the server." };

    expect(deriveQuoteState(ITEMS, "k1", { key: "k1", result: failed }, null)).toEqual({
      status: "error",
      message: "We could not reach the server.",
    });
  });

  it("does not show the failure of an older cart as the failure of this one", () => {
    const failed: QuoteResult = { status: "error", message: "old failure" };

    expect(deriveQuoteState(ITEMS, "k2", { key: "k1", result: failed }, null)).toEqual({ status: "loading", previous: null });
  });
});
