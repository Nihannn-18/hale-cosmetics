import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ProductStockToggleView } from "@/components/product-stock-toggle";
import { findAll } from "@/lib/test-tree";

const view = (overrides: Partial<Parameters<typeof ProductStockToggleView>[0]> = {}) => ProductStockToggleView({ name: "Alpha Arbutin Serum", inStock: true, pending: false, error: null, onToggle: () => {}, ...overrides });

describe("ProductStockToggleView", () => {
  it("offers Mark out of stock on a product that is in stock, and Back in stock on one that is not, named with the product", () => {
    expect(renderToStaticMarkup(view())).toContain('aria-label="Mark out of stock, Alpha Arbutin Serum"');
    expect(renderToStaticMarkup(view({ inStock: false }))).toContain(">Back in stock</button>");
  });

  it("is the quiet button for the everyday change and the ink one for the step that needs the owner", () => {
    expect(renderToStaticMarkup(view())).toMatch(/class="[^"]*border border-line-1 bg-paper/);
    expect(renderToStaticMarkup(view())).not.toContain("bg-ink");
    expect(renderToStaticMarkup(view({ inStock: false }))).toMatch(/class="[^"]*bg-ink/);
  });

  it("changes the flag when pressed", () => {
    const onToggle = vi.fn();
    const [button] = findAll(view({ onToggle }), (element) => element.type === "button");

    (button.props.onClick as () => void)();

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("waits while the change is on its way: disabled and marked busy", () => {
    expect(renderToStaticMarkup(view({ pending: true }))).toMatch(/<button[^>]*disabled=""/);
    expect(renderToStaticMarkup(view({ pending: true }))).toContain('aria-busy="true"');
    expect(renderToStaticMarkup(view())).not.toContain('disabled=""');
  });

  it("says what went wrong in the API's words, as an alert in clay, and says nothing otherwise", () => {
    expect(renderToStaticMarkup(view({ error: "Could not save." }))).toMatch(/<span role="alert"[^>]*text-clay[^>]*>Could not save\.<\/span>/);
    expect(renderToStaticMarkup(view())).not.toContain("alert");
  });
});
