import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { CartDrawerPanel, DrawerLine } from "@/components/cart-drawer";
import { RetryButtonView } from "@/components/ui/retry-button";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import type { Cart } from "@/lib/cart";
import type { Quote } from "@/lib/quote";
import { findAll } from "@/lib/test-tree";
import type { QuoteState } from "@/lib/use-quote";

const CART: Cart = {
  lines: [
    { product: { id: 4, name: "Alpha Arbutin Serum", sizeLabel: "15 ml", categoryName: "Serums", packagingType: "DROPPER", imageUrl: null, imageAlt: null }, quantity: 2 },
    { product: { id: 9, name: "SPF Cream", sizeLabel: "SPF 50 PA+++", categoryName: "Sun care", packagingType: "TUBE", imageUrl: null, imageAlt: null }, quantity: 1 },
  ],
};

// The quote's numbers are deliberately NOT the sum of its lines (4,000 + 1,750 is 5,750): the drawer must show the API's subtotal as
// it is and add nothing up (rule R7).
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

const READY: QuoteState = { status: "ready", quote: QUOTE };

function props(overrides: Partial<Parameters<typeof CartDrawerPanel>[0]> = {}) {
  return { cart: CART, quote: READY, onClose: () => {}, onQuantity: () => {}, onRetry: () => {}, ...overrides };
}

const html = (overrides: Partial<Parameters<typeof CartDrawerPanel>[0]> = {}) => renderToStaticMarkup(<CartDrawerPanel {...props(overrides)} />);

// The v2 cart drawer (Public-v2-Shopping, "Cart drawer"): a glass panel with "Your cart" and a close button, the lines, then the subtotal,
// a note about delivery and the Checkout button.
describe("CartDrawerPanel", () => {
  it("has the design's header: Your cart, and a close button with a name", () => {
    const markup = html();

    expect(markup).toContain("Your cart");
    expect(markup).toMatch(/<button [^>]*aria-label="Close the cart"/);
  });

  it("closes when the close button is pressed", () => {
    const onClose = vi.fn();
    const tree = CartDrawerPanel(props({ onClose }));
    const [close] = findAll(tree, (element) => element.type === "button" && element.props["aria-label"] === "Close the cart");

    (close.props.onClick as () => void)();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows each product with its 64 px picture, name and size, and its line total from the quote", () => {
    const markup = html();

    expect(markup).toContain("Alpha Arbutin Serum");
    expect(markup).toContain("15 ml");
    expect(markup).toContain("Rs. 4,000");
    expect(markup).toContain("SPF 50 PA+++");
    expect(markup).toContain("Rs. 1,750");
    expect(markup).toContain("plate2");
    expect(markup).toContain("size-16");
  });

  it("brings the lines in one after another, 70 ms apart", () => {
    const markup = html();

    expect(markup).toContain("drawer-line");
    expect(markup).toContain("--line:0");
    expect(markup).toContain("--line:1");
  });

  it("shows the API's subtotal as it is and adds nothing up (rule R7)", () => {
    const markup = html();

    expect(markup).toContain("Rs. 9,999");
    expect(markup).not.toContain("Rs. 5,750");
  });

  it("says delivery is worked out at checkout, as the design does", () => {
    expect(html()).toContain("Delivery calculated at checkout.");
  });

  it("has a Checkout link to the checkout when everything can be ordered, and it closes the drawer as the page changes", () => {
    const onClose = vi.fn();
    const tree = CartDrawerPanel(props({ onClose }));
    const [link] = findAll(tree, (element) => element.props.href === "/checkout");

    expect(link).toBeDefined();
    (link.props.onClick as () => void)();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(html()).toMatch(/<a [^>]*href="\/checkout"[^>]*>Checkout</);
  });

  it("has a quantity stepper for each line that can take a line out by going down to nothing", () => {
    const onQuantity = vi.fn();
    const tree = CartDrawerPanel(props({ onQuantity }));
    // Each line is a component of its own, so it is called here to see what it draws.
    const lines = findAll(tree, (element) => element.type === DrawerLine).map((element) => DrawerLine(element.props as Parameters<typeof DrawerLine>[0]));
    const steppers = lines.flatMap((line) => findAll(line, (element) => element.type === QuantityStepper));

    expect(steppers).toHaveLength(2);
    expect(steppers[0].props.min).toBe(0);
    expect(steppers[0].props.size).toBe("compact");
    (steppers[0].props.onChange as (value: number) => void)(0);
    expect(onQuantity).toHaveBeenCalledWith(4, 0);
    (steppers[1].props.onChange as (value: number) => void)(3);
    expect(onQuantity).toHaveBeenCalledWith(9, 3);
  });

  it("has no separate Remove button: the design's drawer has only the stepper", () => {
    expect(html()).not.toContain("Remove");
  });

  it("is the design's empty state for an empty cart, with no subtotal and no Checkout", () => {
    const markup = html({ cart: { lines: [] }, quote: { status: "empty" } });

    expect(markup).toContain("Add a serum to get started.");
    expect(markup).toMatch(/<a [^>]*href="\/shop"[^>]*>Shop skincare</);
    expect(markup).not.toContain("Subtotal");
    expect(markup).not.toContain("Checkout");
  });

  it("draws placeholders, not numbers, while the prices are on their way, and has no Checkout yet", () => {
    const markup = html({ quote: { status: "loading", previous: null } });

    expect(markup).toContain("skeleton");
    expect(markup).not.toContain("Rs. ");
    expect(markup).toMatch(/<button [^>]*\sdisabled=""[^>]*>Checkout</);
    expect(markup).toContain('aria-busy="true"');
  });

  it("keeps the last prices, dimmed, while a new quote is on its way", () => {
    const markup = html({ quote: { status: "loading", previous: QUOTE } });

    expect(markup).toContain("Rs. 9,999");
    expect(markup).toContain("opacity-60");
  });

  it("says what went wrong and offers to try again, with dashes and not made-up prices", () => {
    const onRetry = vi.fn();
    const tree = CartDrawerPanel(props({ quote: { status: "error", message: "We could not price your cart. Please try again." }, onRetry }));
    const markup = renderToStaticMarkup(tree);
    const [retry] = findAll(tree, (element) => element.type === RetryButtonView);

    expect(markup).toContain("Prices could not load. Your items are safe; try again in a moment.");
    expect(markup).toContain('role="alert"');
    expect(markup).not.toContain("Rs. ");
    expect(markup).toMatch(/<button [^>]*\sdisabled=""[^>]*>Checkout</);
    (retry.props.onClick as () => void)();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("says a product that cannot be ordered cannot, and holds the Checkout back until it is taken out", () => {
    const unavailable: Quote = {
      ...QUOTE,
      items: [{ productId: 4, productName: "Alpha Arbutin Serum", quantity: 2, available: false }, QUOTE.items[1]],
      canOrder: false,
    };
    const markup = html({ quote: { status: "ready", quote: unavailable } });

    expect(markup).toContain("Not available right now");
    expect(markup).toContain("Remove the products that are not available to go on.");
    expect(markup).toMatch(/<button [^>]*\sdisabled=""[^>]*>Checkout</);
  });

  it("has the Checkout button across the whole row, with its arrow at the far end", () => {
    expect(html()).toMatch(/<a [^>]*w-full justify-between[^>]*href="\/checkout"|<a [^>]*href="\/checkout"[^>]*w-full justify-between/);
  });

  it("is glass-free inside: no first-round token, no capitals", () => {
    expect(html()).not.toMatch(/espresso|ivory|champagne|font-display|uppercase|tracking-|shimmer/);
  });

  it("holds its own scroll: the lines scroll and the header and the total stay put", () => {
    const markup = html();

    expect(markup).toContain("overflow-y-auto");
    expect(markup).toContain("flex-col");
  });
});
