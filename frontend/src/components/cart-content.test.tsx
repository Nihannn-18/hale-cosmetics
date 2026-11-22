import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { CartContent, CartSkeleton, unavailableNotice } from "@/components/cart-content";
import type { Cart } from "@/lib/cart";
import type { Quote } from "@/lib/quote";
import type { QuoteState } from "@/lib/use-quote";
import { findAll } from "@/lib/test-tree";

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
  return renderToStaticMarkup(<CartContent cart={cart} quote={quote} onQuantity={NOOP} onRetry={NOOP} />);
}

// The cart page of the v2 design (Public-v2-Shopping, "Cart page").
describe("CartContent, empty", () => {
  it("is the design's empty state, the whole page, with a way back to the shop", () => {
    const html = render({ lines: [] }, { status: "empty" });

    expect(html).toContain("Add a serum to get started.");
    expect(html).toContain("px-8 py-24");
    expect(html).toMatch(/<a [^>]*href="\/shop"[^>]*>Shop skincare</);
    expect(html).not.toContain("Summary");
  });
});

describe("CartContent, with a quote", () => {
  const html = render(CART, { status: "ready", quote: QUOTE });

  it("shows each product with its picture, name, size and unit price, the quantity, and its line total", () => {
    expect(html).toContain("Alpha Arbutin Serum");
    expect(html).toContain("15 ml · Rs. 2,000 each");
    expect(html).toContain("Rs. 4,000");
    expect(html).toContain("SPF 50 PA+++ · Rs. 1,750 each");
    expect(html).toContain('data-packaging="dropper"');
    expect(html).toContain('data-packaging="tube"');
  });

  it("has a 44 px stepper on every line, which takes the line out by going down to nothing, and no separate Remove", () => {
    expect(html).toContain("Decrease quantity of Alpha Arbutin Serum");
    expect(html).toContain("Increase quantity of SPF Cream");
    expect(html).toContain("h-11");
    expect(html).not.toContain(">Remove<");
  });

  it("lets a line go down to nothing: the minus is not held at one", () => {
    expect(html).toMatch(/<button[^>]*aria-label="Decrease quantity of SPF Cream"(?![^>]*\sdisabled="")/);
  });

  it("shows the API's subtotal as it came, in the summary, and says delivery is worked out at checkout", () => {
    expect(html).toMatch(/<h2[^>]*>Summary<\/h2>/);
    expect(html).toContain("Rs. 9,999");
    expect(html).not.toContain("Rs. 5,750");
    expect(html).toContain("Delivery calculated at checkout.");
  });

  it("offers Checkout as a link to the checkout, and Keep shopping, in the grey summary box", () => {
    expect(html).toMatch(/<a [^>]*href="\/checkout"[^>]*>Checkout</);
    expect(html).toMatch(/<a [^>]*href="\/shop"[^>]*>Keep shopping</);
    expect(html).toContain("bg-paper-3 p-7");
  });

  it("puts the summary under the lines when the page is under 900 px wide, measured on the page", () => {
    expect(html).toContain("@max-[900px]/page:grid-cols-[minmax(0,1fr)]");
    expect(html).toContain("grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]");
  });

  it("has no first-round tokens", () => {
    expect(html).not.toMatch(/espresso|champagne|hairline|font-display|uppercase/);
  });
});

describe("CartContent, while the prices come", () => {
  it("shows the lines at once, dimmed and with the last prices while new ones come, and holds Checkout", () => {
    const html = render(CART, { status: "loading", previous: QUOTE });

    expect(html).toContain("opacity-60");
    expect(html).toContain("Rs. 9,999");
    expect(html).toContain('aria-busy="true"');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Checkout</);
  });

  it("shows bars where the prices will be when there is nothing to show yet", () => {
    const html = render(CART, { status: "loading", previous: null });

    expect(html).toContain('class="skeleton block');
    expect(html).not.toContain("Rs. 9,999");
  });
});

describe("CartContent, with a product that is no longer available", () => {
  const gone: Quote = {
    ...QUOTE,
    items: [QUOTE.items[0], { productId: 9, quantity: 1, available: false }],
    canOrder: false,
  };
  const html = render(CART, { status: "ready", quote: gone });

  it("says so above the lines, in amber, with the name, and tells the person what to do", () => {
    expect(html).toContain("One item is no longer available.");
    expect(html).toContain("SPF Cream has been taken off the shop. Remove it to carry on to checkout.");
    expect(html).toContain("border-amber bg-amber-tint");
  });

  it("marks the line with a chip and fades its picture, and holds Checkout", () => {
    expect(html).toContain(">No longer available<");
    expect(html).toContain("opacity-50");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Checkout</);
    expect(html).not.toMatch(/<a [^>]*href="\/checkout"/);
  });
});

describe("unavailableNotice", () => {
  it("is said for one, and for several in one list", () => {
    expect(unavailableNotice(["Kojic Soap"])).toEqual({
      lead: "One item is no longer available.",
      rest: "Kojic Soap has been taken off the shop. Remove it to carry on to checkout.",
    });
    expect(unavailableNotice(["Kojic Soap", "SPF Cream"])).toEqual({
      lead: "2 items are no longer available.",
      rest: "Kojic Soap and SPF Cream have been taken off the shop. Remove them to carry on to checkout.",
    });
    expect(unavailableNotice(["A", "B", "C"]).rest).toBe("A, B and C have been taken off the shop. Remove them to carry on to checkout.");
  });
});

describe("CartContent, when the prices could not be had", () => {
  const failed: QuoteState = { status: "error", message: "We could not price your cart. Please try again." };

  it("says so in clay and that nothing was lost, holds Checkout, and shows a dash for the prices", () => {
    const html = render(CART, failed);

    expect(html).toContain("Prices could not load.");
    expect(html).toContain("Nothing has been lost. Try again in a moment; checkout is held until the prices are back.");
    expect(html).toContain("border-clay bg-clay-tint");
    expect(html).toContain('role="alert"');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Checkout</);
    expect(html).toContain(">—<");
  });

  it("asks again when Try again is pressed", () => {
    const onRetry = vi.fn();
    const tree = CartContent({ cart: CART, quote: failed, onQuantity: NOOP, onRetry });
    const [retry] = findAll(tree, (element) => element.type === "button" && element.props.onClick === onRetry);

    (retry.props.onClick as () => void)();

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("CartSkeleton", () => {
  it("is a loading state and not an empty cart", () => {
    const html = renderToStaticMarkup(<CartSkeleton />);

    expect(html).toContain('aria-label="Loading your cart"');
    expect(html).not.toContain("Add a serum to get started.");
  });
});
