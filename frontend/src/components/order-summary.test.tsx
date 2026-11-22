import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { OrderSummary } from "@/components/order-summary";
import type { Cart } from "@/lib/cart";
import type { Quote } from "@/lib/quote";
import type { QuoteState } from "@/lib/use-quote";

const CART: Cart = {
  lines: [
    { product: { id: 4, name: "Alpha Arbutin Serum", sizeLabel: "15 ml", categoryName: "Serums", packagingType: "DROPPER", imageUrl: null, imageAlt: null }, quantity: 2 },
    { product: { id: 9, name: "SPF Cream", sizeLabel: null, categoryName: "Sun care", packagingType: "TUBE", imageUrl: null, imageAlt: null }, quantity: 1 },
  ],
};

// 4,000 + 1,750 + 450 would be 6,200; the quote says 7,777, and that is what must be shown.
const DELIVERY_QUOTE: Quote = {
  fulfilmentType: "DELIVERY",
  items: [
    { productId: 4, productName: "Alpha Arbutin Serum", unitPrice: "2000.00", quantity: 2, lineTotal: "4000.00", available: true },
    { productId: 9, productName: "SPF Cream", unitPrice: "1750.00", quantity: 1, lineTotal: "1750.00", available: true },
  ],
  subtotal: "5750.00",
  deliveryFee: "450.00",
  total: "7777.00",
  canOrder: true,
};

function render(quote: QuoteState, overrides: Partial<Parameters<typeof OrderSummary>[0]> = {}) {
  return renderToStaticMarkup(<OrderSummary cart={CART} quote={quote} busy={false} formError={undefined} {...overrides} />);
}

// The summary beside the checkout form (Public-v2-Shopping, "Checkout").
describe("OrderSummary, with a quote", () => {
  const html = render({ status: "ready", quote: DELIVERY_QUOTE });

  it("is the grey box that stays in view beside the form, and sits below it under 900 px of the page", () => {
    expect(html).toMatch(/<aside[^>]*sticky top-\[104px\][^>]*bg-paper-3[^>]*p-7[^>]*@max-\[900px\]\/page:static/);
    expect(html).toMatch(/<h2[^>]*>Your order<\/h2>/);
  });

  it("lists each product with its quantity and the API's line total", () => {
    expect(html).toContain("2 × Alpha Arbutin Serum");
    expect(html).toContain("Rs. 4,000");
    expect(html).toContain("1 × SPF Cream");
    expect(html).toContain("Rs. 1,750");
  });

  it("shows the subtotal, the delivery fee and the API's total as they came, and says the server works them out", () => {
    expect(html).toContain("Subtotal");
    expect(html).toContain("Rs. 5,750");
    expect(html).toContain("Delivery");
    expect(html).toContain("Rs. 450");
    expect(html).toContain("Total");
    expect(html).toContain("Rs. 7,777");
    expect(html).not.toContain("Rs. 6,200");
    expect(html).toContain("Every amount here is worked out by the server, never by this page.");
  });

  it("has no Payment row, which the board's summary does not have", () => {
    expect(html).not.toContain("Payment");
  });

  it("has the Place order pill, which submits the form, and is not held back", () => {
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Place order<span data-badge/);
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Place order</);
  });

  it("says No delivery fee when there is none, the board's words", () => {
    const free = render({ status: "ready", quote: { ...DELIVERY_QUOTE, fulfilmentType: "COLLECTION", deliveryFee: "0.00", total: "5750.00" } });

    expect(free).toContain("No delivery fee");
    expect(free).not.toContain("Free");
  });

  it("has no first-round tokens", () => {
    expect(html).not.toMatch(/espresso|champagne|hairline|font-display|uppercase/);
  });
});

describe("OrderSummary, a product that cannot be ordered", () => {
  const flagged: Quote = {
    ...DELIVERY_QUOTE,
    items: [DELIVERY_QUOTE.items[0], { productId: 9, productName: "SPF Cream", quantity: 1, available: false }],
    subtotal: "4000.00",
    total: "4450.00",
    canOrder: false,
  };
  const html = render({ status: "ready", quote: flagged });

  it("flags it, shows no price for it, and holds Place order back", () => {
    expect(html).toContain("No longer available");
    expect(html).not.toContain("Rs. 1,750");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Place order</);
  });

  it("points to the cart, where it can be removed", () => {
    expect(html).toContain("Remove the products that are not available to go on.");
    expect(html).toMatch(/<a [^>]*href="\/cart"[^>]*>Back to your cart</);
  });
});

describe("OrderSummary, while prices are on their way or could not be had", () => {
  it("shows bars where the prices will be and holds Place order back while waiting", () => {
    const html = render({ status: "loading", previous: null });

    expect(html).toContain('class="skeleton block');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Place order</);
  });

  it("keeps the last totals, dimmed, while a new answer comes", () => {
    const html = render({ status: "loading", previous: DELIVERY_QUOTE });

    expect(html).toContain("Rs. 7,777");
    expect(html).toContain("opacity-60");
    expect(html).toContain('aria-busy="true"');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Place order</);
  });

  it("says why it cannot go on when the prices could not be had, in a clay box", () => {
    const html = render({ status: "error", message: "We could not reach the server." });

    expect(html).toContain("We could not reach the server.");
    expect(html).toContain("border-clay bg-clay-tint");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Place order</);
  });
});

describe("OrderSummary, while an order is being placed", () => {
  const html = render({ status: "ready", quote: DELIVERY_QUOTE }, { busy: true });

  it("holds the button with a spinner and says what is happening, so a second click cannot place a second order", () => {
    expect(html).toMatch(/<button[^>]*aria-busy="true"[^>]*disabled=""[^>]*>Placing your order|<button[^>]*disabled=""[^>]*aria-busy="true"[^>]*>Placing your order/);
    expect(html).toContain("motion-safe:animate-spin");
    expect(html).not.toContain(">Place order<");
  });
});

describe("OrderSummary, when the API refused the order", () => {
  it("shows the reason where the person is looking, as an alert in a clay box", () => {
    const html = render({ status: "ready", quote: DELIVERY_QUOTE }, { formError: "SPF Cream is not available right now." });

    expect(html).toContain('role="alert"');
    expect(html).toContain("SPF Cream is not available right now.");
    expect(html).toContain("border-clay bg-clay-tint");
  });
});
