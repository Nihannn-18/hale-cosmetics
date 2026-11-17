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
  return renderToStaticMarkup(
    <OrderSummary
      cart={CART}
      quote={quote}
      fulfilmentLabel="Delivery"
      paymentLabel="Cash on delivery"
      busy={false}
      formError={undefined}
      {...overrides}
    />,
  );
}

describe("OrderSummary, with a quote", () => {
  const html = render({ status: "ready", quote: DELIVERY_QUOTE });

  it("lists each product with its quantity and the API's line total", () => {
    expect(html).toContain("2 × Alpha Arbutin Serum");
    expect(html).toContain("Rs. 4,000");
    expect(html).toContain("1 × SPF Cream");
    expect(html).toContain("Rs. 1,750");
  });

  it("shows the delivery fee, the payment choice, and the API's total as it came", () => {
    expect(html).toContain("Delivery");
    expect(html).toContain("Rs. 450");
    expect(html).toContain("Payment");
    expect(html).toContain("Cash on delivery");
    expect(html).toContain("Total");
    expect(html).toContain("Rs. 7,777");
    expect(html).not.toContain("Rs. 6,200");
  });

  it("has the Place order button and the design's note", () => {
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Place order</);
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Place order</);
    expect(html).toContain("Totals come from the catalogue. We confirm your order by phone before dispatch.");
  });

  it("says Free when there is no delivery fee", () => {
    const free = render({ status: "ready", quote: { ...DELIVERY_QUOTE, deliveryFee: "0.00", total: "5750.00" } });

    expect(free).toContain("Free");
  });

  it("names the row after the choice, so a collection order says Collection", () => {
    const collection = render(
      { status: "ready", quote: { ...DELIVERY_QUOTE, fulfilmentType: "COLLECTION", deliveryFee: "0.00" } },
      { fulfilmentLabel: "Collection" },
    );

    expect(collection).toContain("Collection");
    expect(collection).not.toContain(">Delivery<");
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
    expect(html).toContain("Not available right now");
    expect(html).not.toContain("Rs. 1,750");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Place order</);
  });

  it("points to the cart, where it can be removed", () => {
    expect(html).toContain("Remove the products that are not available to go on.");
    expect(html).toMatch(/<a [^>]*href="\/cart"[^>]*>Back to your cart</);
  });
});

describe("OrderSummary, while prices are on their way or could not be had", () => {
  it("shows placeholders and holds Place order back while waiting", () => {
    const html = render({ status: "loading", previous: null });

    expect(html).toContain("shimmer");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Place order</);
  });

  it("keeps the last totals, dimmed, while a new answer comes", () => {
    const html = render({ status: "loading", previous: DELIVERY_QUOTE });

    expect(html).toContain("Rs. 7,777");
    expect(html).toContain('aria-busy="true"');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Place order</);
  });

  it("says why it cannot go on when the prices could not be had", () => {
    const html = render({ status: "error", message: "We could not reach the server." });

    expect(html).toContain("We could not reach the server.");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Place order</);
  });
});

describe("OrderSummary, while an order is being placed", () => {
  it("disables Place order so a second click cannot place a second order", () => {
    const html = render({ status: "ready", quote: DELIVERY_QUOTE }, { busy: true });

    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Place order</);
    expect(html).toContain('aria-busy="true"');
  });
});

describe("OrderSummary, when the API refused the order", () => {
  it("shows the reason where the person is looking, as an alert", () => {
    const html = render({ status: "ready", quote: DELIVERY_QUOTE }, { formError: "SPF Cream is not available right now." });

    expect(html).toContain('role="alert"');
    expect(html).toContain("SPF Cream is not available right now.");
  });
});
