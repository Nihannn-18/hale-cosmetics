import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { QuantityStepper } from "@/components/quantity-stepper";

function render(props: Partial<Parameters<typeof QuantityStepper>[0]> = {}) {
  return renderToStaticMarkup(<QuantityStepper value={2} onChange={() => {}} label="Alpha Arbutin Serum" {...props} />);
}

// The minus, the number and the plus from the design, on the product page (large) and on each cart line (small).
describe("QuantityStepper", () => {
  it("shows the quantity between a minus and a plus", () => {
    const html = render({ value: 3 });

    expect(html).toMatch(/>−<[\s\S]*>3<[\s\S]*>\+</);
  });

  it("names its buttons after the product, so a screen reader knows which one it changes", () => {
    const html = render();

    expect(html).toContain('aria-label="Decrease quantity of Alpha Arbutin Serum"');
    expect(html).toContain('aria-label="Increase quantity of Alpha Arbutin Serum"');
  });

  it("announces a change of quantity politely", () => {
    expect(render()).toMatch(/<span[^>]*aria-live="polite"[^>]*>2</);
  });

  it("cannot go below the least or above the most", () => {
    const atLeast = render({ value: 1, min: 1 });
    const atMost = render({ value: 20, max: 20 });

    expect(atLeast).toMatch(/<button[^>]*aria-label="Decrease[^"]*"[^>]*disabled=""|<button[^>]*disabled=""[^>]*aria-label="Decrease/);
    expect(atLeast).not.toMatch(/<button[^>]*aria-label="Increase[^"]*"[^>]*disabled=""/);
    expect(atMost).toMatch(/<button[^>]*aria-label="Increase[^"]*"[^>]*disabled=""|<button[^>]*disabled=""[^>]*aria-label="Increase/);
  });

  it("lets a cart line go down to nothing, which removes it (the design's minus does)", () => {
    const html = render({ value: 1, min: 0 });

    expect(html).not.toMatch(/<button[^>]*aria-label="Decrease[^"]*"[^>]*disabled=""/);
  });

  it("is a touch-sized control", () => {
    expect(render({ size: "large" })).toContain("h-12");
    expect(render({ size: "small" })).toContain("h-[38px]");
  });
});
