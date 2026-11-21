import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CartContent, CartSkeleton } from "@/components/cart-content";
import type { Cart } from "@/lib/cart";
import type { Quote } from "@/lib/quote";
import type { QuoteState } from "@/lib/use-quote";

const CART: Cart = {
  lines: [
    {
      product: { id: 4, name: "Alpha Arbutin Serum", sizeLabel: "15 ml", categoryName: "Serums", packagingType: "DROPPER", imageUrl: null, imageAlt: null },
      quantity: 2,
    },
    {
      product: { id: 9, name: "SPF Cream", sizeLabel: "SPF 50 PA+++", categoryName: "Sun care", packagingType: "TUBE", imageUrl: null, imageAlt: null },
      quantity: 1,
    },
  ],
};

// The quote's numbers are deliberately NOT the sum of its lines (4,000 + 1,750 would be 5,750): the page must show the API's
// subtotal as it is, never add anything up (rule R7).
const QUOTE: Quote = {
  fulfilmentType: "COLLECTION",
  items: [
    { productId: 4, productName: "Alpha Arbutin Serum", unitPrice: "2000.00", quantity: 2, lineTotal: "4000.00", available: true },
    { productId: 9, productName: "SPF Cream", unitPrice: "1750.00", quantity: 1, lineTotal: "1750.00", available: true },
  ],
  subtotal: "9999.00",
  deliveryFee: "0.00",
  total: "9999.00",
  canOrder: true,
};

const NOOP = () => {};

function render(cart: Cart, quote: QuoteState) {
  return renderToStaticMarkup(<CartContent cart={cart} quote={quote} onQuantity={NOOP} onRemove={NOOP} onRetry={NOOP} />);
}

describe("CartContent, empty", () => {
  it("is the design's empty state, with a way back to the shop", () => {
    const html = render({ lines: [] }, { status: "empty" });

    expect(html).toContain("Your cart is empty");
    expect(html).toContain("Nothing added yet.");
    expect(html).toMatch(/<a [^>]*href="\/shop"[^>]*>Browse products</);
    expect(html).not.toContain("Order summary");
  });
});

describe("CartContent, with a quote", () => {
  const html = render(CART, { status: "ready", quote: QUOTE });

  it("shows each product with its picture, name, size and price, the quantity, and its line total", () => {
    expect(html).toContain("Alpha Arbutin Serum");
    expect(html).toContain("15 ml · Rs. 2,000");
    expect(html).toContain("Rs. 4,000");
    expect(html).toContain("SPF 50 PA+++ · Rs. 1,750");
    expect(html).toContain('data-packaging="dropper"');
    expect(html).toContain('data-packaging="tube"');
  });

  it("has a stepper and a Remove button on every line", () => {
    expect(html).toContain("Decrease quantity of Alpha Arbutin Serum");
    expect(html).toContain("Increase quantity of SPF Cream");
    expect(html.match(/>Remove</g)).toHaveLength(2);
  });

  it("shows the API's subtotal exactly as it came, and never adds anything up", () => {
    expect(html).toContain("Rs. 9,999");
    expect(html).not.toContain("Rs. 5,750");
  });

  it("says delivery is calculated next, because it depends on a choice made at checkout", () => {
    expect(html).toContain("Order summary");
    expect(html).toContain("Subtotal");
    expect(html).toContain("Delivery");
    expect(html).toContain("Calculated next");
  });

  it("leads on to checkout", () => {
    expect(html).toMatch(/<a [^>]*href="\/checkout"[^>]*>Checkout</);
  });
});

describe("CartContent, a product that cannot be ordered", () => {
  const flagged: Quote = {
    ...QUOTE,
    items: [QUOTE.items[0], { productId: 9, productName: "SPF Cream", quantity: 1, available: false }],
    subtotal: "4000.00",
    total: "4000.00",
    canOrder: false,
  };
  const html = render(CART, { status: "ready", quote: flagged });

  it("says which line is not available and shows no price for it", () => {
    expect(html).toContain("Not available right now");
    expect(html).not.toContain("Rs. 1,750");
  });

  it("holds the Checkout button back, and says what to do", () => {
    expect(html).not.toMatch(/<a [^>]*href="\/checkout"/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Checkout</);
    expect(html).toContain("Remove the products that are not available to go on.");
  });

  it("still lets the person remove it", () => {
    expect(html.match(/>Remove</g)).toHaveLength(2);
  });

  it("shows no price for it even if the API sent one along, because nobody is charged for what cannot be ordered", () => {
    const withPrice: Quote = {
      ...flagged,
      items: [flagged.items[0], { productId: 9, productName: "SPF Cream", unitPrice: "1750.00", quantity: 1, lineTotal: "1750.00", available: false }],
    };

    const priced = render(CART, { status: "ready", quote: withPrice });

    expect(priced).toContain("Not available right now");
    expect(priced).not.toContain("Rs. 1,750");
  });
});

describe("CartContent, while prices are on their way", () => {
  it("shows placeholders and no Checkout link before the first answer", () => {
    const html = render(CART, { status: "loading", previous: null });

    expect(html).toContain("shimmer");
    expect(html).not.toMatch(/<a [^>]*href="\/checkout"/);
    expect(html).toContain("Alpha Arbutin Serum");
  });

  it("keeps showing the last prices, marked as updating, when the cart has just changed", () => {
    const html = render(CART, { status: "loading", previous: QUOTE });

    expect(html).toContain("Rs. 9,999");
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toMatch(/<a [^>]*href="\/checkout"/);
  });
});

describe("CartContent, when the prices could not be had", () => {
  const html = render(CART, { status: "error", message: "We could not reach the server. Check your connection and try again." });

  it("says what went wrong in the API's words and offers Try again", () => {
    expect(html).toContain("We could not reach the server. Check your connection and try again.");
    expect(html).toMatch(/<button[^>]*>Try again</);
    expect(html).toContain('role="alert"');
  });

  it("holds Checkout back and still shows what is in the cart", () => {
    expect(html).not.toMatch(/<a [^>]*href="\/checkout"/);
    expect(html).toContain("Alpha Arbutin Serum");
  });
});

describe("CartSkeleton", () => {
  it("is a quiet loading state for the moment before the cart has been read, not an empty cart", () => {
    const html = renderToStaticMarkup(<CartSkeleton />);

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-label="Loading your cart"');
    expect(html).toContain("shimmer");
    expect(html).not.toContain("Your cart is empty");
  });
});
