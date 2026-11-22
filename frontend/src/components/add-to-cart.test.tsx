import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AddAnswer, AddToCart } from "@/components/add-to-cart";
import type { Product } from "@/lib/catalogue";

const SERUM: Product = {
  id: 4,
  name: "Alpha Arbutin Serum",
  description: null,
  howToUse: null,
  sizeLabel: "15 ml",
  price: "2000.00",
  categoryId: 1,
  categoryName: "Serums",
  packagingType: "DROPPER",
  imageUrl: null,
  imageAlt: null,
  inStock: true,
};

// On the product page (Public-v2-Shopping, "Product"): a 56 px stepper and a 56 px pill, and the problem, if there is one, in amber beside them.
describe("AddToCart", () => {
  it("has a quantity stepper starting at one and an Add to cart button", () => {
    const html = renderToStaticMarkup(<AddToCart product={SERUM} />);

    expect(html).toMatch(/>1</);
    expect(html).toContain("Increase quantity of Alpha Arbutin Serum");
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Add to cart</);
  });

  it("is the large stepper, 56 px, and the primary pill, with the arrow badge", () => {
    const html = renderToStaticMarkup(<AddToCart product={SERUM} />);

    expect(html).toContain("h-14");
    expect(html).toMatch(/<button[^>]*bg-ink[^>]*>Add to cart<span data-badge/);
  });

  it("says nothing about an add that has not happened, and keeps a polite live place for what it will say", () => {
    const html = renderToStaticMarkup(<AddToCart product={SERUM} />);

    expect(html).not.toContain("Added to cart");
    expect(html).toMatch(/<p role="status" aria-live="polite" class="[^"]*text-amber[^"]*empty:hidden"><\/p>/);
  });

  it("offers no way to order a product that is out of stock, and says why beside the grey button", () => {
    const html = renderToStaticMarkup(<AddToCart product={{ ...SERUM, inStock: false }} />);

    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Out of stock</);
    expect(html).toContain("M6 6 18 18");
    expect(html).toContain("We are out of this one. Ask on WhatsApp and we will tell you when it is back.");
    expect(html).not.toContain(">Add to cart<");
    expect(html).not.toContain("Increase quantity");
  });

  it("has no first-round tokens", () => {
    const html = renderToStaticMarkup(<AddToCart product={SERUM} />);

    expect(html).not.toMatch(/espresso|champagne|uppercase|font-display/);
  });
});

// What the person is told beside the button when an add did not simply work. A product that went in is answered by the notice at the
// top right (the design's "Added to cart — ..."), so nothing is written here for it.
describe("AddAnswer", () => {
  it("says nothing when the product went in, because the notice says it (and a screen reader would hear it twice)", () => {
    expect(renderToStaticMarkup(<AddAnswer outcome="added" />)).toBe("");
  });

  it("says the cart now has the most of that product, and gives the number", () => {
    const html = renderToStaticMarkup(<AddAnswer outcome="capped" />);

    expect(html).toContain("Your cart now has the most you can order of this product (20).");
    expect(html).toMatch(/<a [^>]*href="\/cart"/);
    expect(html).toContain("link-draw");
  });

  it("says the cart is full, with the number of different products, and has no link to the cart", () => {
    const html = renderToStaticMarkup(<AddAnswer outcome="full" />);

    expect(html).toContain("Your cart is full (20 different products). Remove one to add this.");
    expect(html).not.toContain("View cart");
  });
});
