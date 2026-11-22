import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HeroSettleView, HeroStepView, type HeroStepName } from "@/components/hero-step";

// The hero's entrance of the v2 design (DS-v2-Motion.dc.html, "Page load"): the chip at 300 ms, the three headline lines out of their own
// masks (900 ms, 110 ms apart from 420 ms), then the paragraph, the buttons and the caption; and the photograph settling from a 1.08 zoom
// over 1.8 s. Each is held back while the splash is up and let go when it ends.
const view = (step: HeroStepName, hidden: boolean) => renderToStaticMarkup(<HeroStepView step={step} hidden={hidden}>words</HeroStepView>);

describe("HeroStepView", () => {
  it.each([
    ["chip", "duration-600 delay-300"],
    ["lineOne", "duration-900 delay-420"],
    ["lineTwo", "duration-900 delay-530"],
    ["lineThree", "duration-900 delay-640"],
    ["paragraph", "duration-600 delay-900"],
    ["actions", "duration-600 delay-1020"],
    ["caption", "duration-600 delay-1140"],
  ] as const)("%s takes %s, the design's numbers", (step, timing) => {
    expect(view(step, false)).toContain(timing);
  });

  it("slides each headline line up out of its own mask, with only the line's own space showing", () => {
    for (const line of ["lineOne", "lineTwo", "lineThree"] as const) {
      const html = view(line, true);

      expect(html).toMatch(/^<span class="block overflow-hidden">/);
      expect(html).toContain("translate-y-full");
      expect(view(line, false)).toContain("translate-y-0");
      expect(html).not.toContain("opacity-0");
    }
  });

  it("fades the other parts up from 16 px below, and puts them in place when it is let go", () => {
    for (const step of ["chip", "paragraph", "actions", "caption"] as const) {
      expect(view(step, true)).toContain("opacity-0 translate-y-4");
      expect(view(step, false)).toContain("opacity-100 translate-y-0");
    }
  });

  it("uses the design's curve and does not move for reduced motion", () => {
    for (const step of ["chip", "lineOne", "caption"] as const) {
      const html = view(step, false);

      expect(html).toContain("ease-hale");
      expect(html).toContain("motion-reduce:transition-none");
    }
  });

  it("has nothing left of the first round: no eyebrow, no script line, no capitals", () => {
    expect(view("chip", false)).not.toMatch(/uppercase|tracking-|font-script|font-display|champagne|espresso/);
  });
});

describe("HeroSettleView", () => {
  it("holds the photograph at a 1.08 zoom while the splash is up and settles it to 1 over 1.8 s", () => {
    const held = renderToStaticMarkup(<HeroSettleView hidden>x</HeroSettleView>);
    const free = renderToStaticMarkup(<HeroSettleView hidden={false}>x</HeroSettleView>);

    expect(held).toContain("scale-[1.08]");
    expect(free).toContain("scale-100");
    expect(free).toContain("duration-1800");
    expect(free).toContain("ease-hale");
    expect(free).toContain("motion-reduce:transition-none");
  });

  it("clips the zoom to the hero", () => {
    expect(renderToStaticMarkup(<HeroSettleView hidden>x</HeroSettleView>)).toContain("overflow-hidden");
  });
});
