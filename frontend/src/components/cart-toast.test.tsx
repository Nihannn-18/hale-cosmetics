import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CartToastView } from "@/components/cart-toast";

// The design's notice: a dark box at the top right that fades and slides down into place for a few seconds, then away.
describe("CartToastView", () => {
  it("shows the words it was given", () => {
    const html = renderToStaticMarkup(<CartToastView toast={{ id: 1, message: "Added to cart — Alpha Arbutin Serum" }} />);

    expect(html).toContain("Added to cart — Alpha Arbutin Serum");
    expect(html).toContain("opacity-100");
  });

  it("is a polite announcement for a screen reader, and is always on the page so a new notice is announced", () => {
    const shown = renderToStaticMarkup(<CartToastView toast={{ id: 1, message: "Added" }} />);
    const hidden = renderToStaticMarkup(<CartToastView toast={null} />);

    for (const html of [shown, hidden]) {
      expect(html).toMatch(/<p role="status" aria-live="polite" aria-atomic="true" class="sr-only">/);
    }
    expect(shown).toMatch(/aria-atomic="true" class="sr-only">Added<\/p>/);
    expect(hidden).toMatch(/aria-atomic="true" class="sr-only"><\/p>/);
  });

  it("draws the box for the eye only, so a screen reader does not hear it twice", () => {
    expect(renderToStaticMarkup(<CartToastView toast={{ id: 1, message: "Added" }} />)).toMatch(/<div aria-hidden="true" class="[^"]*bg-espresso-900/);
  });

  it("keeps the last words in the box while it fades out, for the eye, and announces nothing then", () => {
    const html = renderToStaticMarkup(<CartToastView toast={null} fading="Added to cart — Serum" />);

    expect(html).toMatch(/opacity-0">Added to cart — Serum<\/div>/);
    expect(html).toMatch(/sr-only"><\/p>/);
  });

  it("says nothing and is see-through and lifted a little when there is no notice", () => {
    const html = renderToStaticMarkup(<CartToastView toast={null} />);

    expect(html).toContain("opacity-0");
    expect(html).toContain("-translate-y-[10px]");
    expect(html).not.toContain("Added");
    expect(html).not.toContain("—");
  });

  it("sits at the top right under the header and over it, and never catches a click", () => {
    const html = renderToStaticMarkup(<CartToastView toast={null} />);

    expect(html).toContain("pointer-events-none");
    expect(html).toContain("fixed");
    expect(html).toContain("top-[80px]");
    expect(html).toContain("right-[clamp(14px,4vw,32px)]");
    expect(html).toContain("z-110");
  });

  it("is the design's dark box with light words", () => {
    const html = renderToStaticMarkup(<CartToastView toast={{ id: 1, message: "Added" }} />);

    expect(html).toContain("bg-espresso-900");
    expect(html).toContain("text-ivory");
    expect(html).toContain("rounded-md");
    expect(html).toContain("px-[18px]");
    expect(html).toContain("py-[13px]");
  });

  it("fades and slides in 300 ms with the design's easing, and not at all for reduced motion", () => {
    const html = renderToStaticMarkup(<CartToastView toast={null} />);

    expect(html).toContain("duration-300");
    expect(html).toContain("ease-hale");
    expect(html).toContain("motion-reduce:transition-none");
  });
});
