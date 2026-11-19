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

// On the product page, between the product's details and "Ask on WhatsApp".
describe("AddToCart", () => {
  it("has a quantity stepper starting at one and an Add to cart button", () => {
    const html = renderToStaticMarkup(<AddToCart product={SERUM} />);

    expect(html).toMatch(/>1</);
    expect(html).toContain("Increase quantity of Alpha Arbutin Serum");
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Add to cart</);
  });

  it("puts whatever it is given in the same row as the button, as the design puts Ask on WhatsApp", () => {
    const html = renderToStaticMarkup(
      <AddToCart product={SERUM}>
        <a href="https://wa.me/94777654756">Ask on WhatsApp</a>
      </AddToCart>,
    );

    expect(html).toMatch(/Add to cart<\/button><a href="https:\/\/wa.me\/94777654756">Ask on WhatsApp<\/a>/);
  });

  it("says nothing about an add that has not happened", () => {
    const html = renderToStaticMarkup(<AddToCart product={SERUM} />);

    expect(html).not.toContain("Added to cart");
    expect(html).toMatch(/role="status"/);
  });

  it("offers no way to order a product that is out of stock", () => {
    const html = renderToStaticMarkup(<AddToCart product={{ ...SERUM, inStock: false }} />);

    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Out of stock</);
    expect(html).not.toContain(">Add to cart<");
    expect(html).not.toContain("Increase quantity");
  });

  it("still shows what it is given when the product is out of stock", () => {
    const html = renderToStaticMarkup(
      <AddToCart product={{ ...SERUM, inStock: false }}>
        <a href="https://wa.me/94777654756">Ask on WhatsApp</a>
      </AddToCart>,
    );

    expect(html).toContain("Ask on WhatsApp");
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
  });

  it("says the cart is full, with the number of different products, and has no link to the cart", () => {
    const html = renderToStaticMarkup(<AddAnswer outcome="full" />);

    expect(html).toContain("Your cart is full (20 different products). Remove one to add this.");
    expect(html).not.toContain("View cart");
  });
});
