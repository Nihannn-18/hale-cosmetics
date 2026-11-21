import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ProductCard } from "@/components/product-card";
import type { Product } from "@/lib/catalogue";

const serum: Product = {
  id: 4,
  name: "Alpha Arbutin Serum",
  description: "A light serum.",
  howToUse: "Two drops at night.",
  sizeLabel: "15 ml",
  price: "2000.00",
  categoryId: 1,
  categoryName: "Serums",
  packagingType: "DROPPER",
  imageUrl: null,
  imageAlt: null,
  inStock: true,
};

function render(overrides: Partial<Product> = {}) {
  return renderToStaticMarkup(<ProductCard product={{ ...serum, ...overrides }} />);
}

describe("ProductCard", () => {
  it("is one link to the product page", () => {
    const html = render();

    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('href="/shop/4"');
  });

  it("shows the name, the size and category, and the price as Rs.", () => {
    const html = render();

    expect(html).toContain("Alpha Arbutin Serum");
    expect(html).toContain("15 ml · Serums");
    expect(html).toContain("Rs. 2,000");
  });

  it("shows only the category when the product has no size", () => {
    const html = render({ sizeLabel: null });

    expect(html).toContain(">Serums<");
    expect(html).not.toContain("·");
  });

  it("says nothing about stock when the product is in stock", () => {
    expect(render()).not.toContain("Out of stock");
  });

  it("keeps an out-of-stock product in the grid and says so next to the price", () => {
    const html = render({ inStock: false });

    expect(html).toContain("Out of stock");
    expect(html).toContain("Rs. 2,000");
  });

  it("does not make a screen reader read the name twice", () => {
    const html = render();

    // The plate carries the name as text on its label, so it hides itself from screen readers here.
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('role="img"');
  });
});
