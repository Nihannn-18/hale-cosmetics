import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CartToastView } from "@/components/cart-toast";

const toast = { id: 1, message: "Added to cart — Vitamin C Serum" };

// The "Added to cart" notice: the v2 glass pill (ui/notice.tsx), with the words and the timing from the cart's store.
describe("CartToastView", () => {
  it("shows the words it was given in a glass pill at the top right, over a photograph's dark glass", () => {
    const html = renderToStaticMarkup(<CartToastView toast={toast} />);

    expect(html).toContain("Added to cart — Vitamin C Serum");
    expect(html).toContain("glass-photo");
    expect(html).toContain("right-[clamp(14px,4vw,32px)]");
  });

  it("is a polite announcement for a screen reader, and is always on the page so a new notice is announced", () => {
    const shown = renderToStaticMarkup(<CartToastView toast={toast} />);
    const none = renderToStaticMarkup(<CartToastView toast={null} />);

    expect(shown).toMatch(/<p role="status" aria-live="polite" aria-atomic="true" class="sr-only">Added to cart — Vitamin C Serum<\/p>/);
    expect(none).toMatch(/<p role="status" aria-live="polite" aria-atomic="true" class="sr-only"><\/p>/);
  });

  it("draws the pill for the eye only, so a screen reader does not hear it twice", () => {
    expect(renderToStaticMarkup(<CartToastView toast={toast} />)).toMatch(/<div aria-hidden="true" class="[^"]*glass-photo/);
  });

  it("keeps the last words in the pill while it fades out, for the eye, and announces nothing then", () => {
    const html = renderToStaticMarkup(<CartToastView toast={null} fading="Added to cart — Serum" />);

    expect(html).toMatch(/opacity-0[^>]*>[\s\S]*Added to cart — Serum/);
    expect(html).toMatch(/class="sr-only"><\/p>/);
  });

  it("is see-through and lifted a little when there is no notice, and in place when there is one", () => {
    expect(renderToStaticMarkup(<CartToastView toast={null} />)).toContain("-translate-y-2.5 opacity-0");
    expect(renderToStaticMarkup(<CartToastView toast={toast} />)).toContain("translate-y-0 opacity-100");
  });

  it("never catches a click meant for the page", () => {
    expect(renderToStaticMarkup(<CartToastView toast={toast} />)).toContain("pointer-events-none");
  });

  it("comes in over 450 ms on the curve for things that slide in and out, and only fades for reduced motion", () => {
    const html = renderToStaticMarkup(<CartToastView toast={toast} />);

    expect(html).toContain("duration-450");
    expect(html).toContain("ease-inout");
    expect(html).toContain("motion-reduce:transition-opacity");
  });
});
