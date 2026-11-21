import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HeroStep, HeroStepView, type HeroStepName } from "@/components/hero-step";

let splash = { active: false, played: false };
vi.mock("@/lib/use-splash", () => ({ useSplash: () => splash }));

const view = (step: HeroStepName, hidden: boolean, className = "") =>
  renderToStaticMarkup(
    <HeroStepView step={step} hidden={hidden} className={className}>
      words
    </HeroStepView>,
  );

const TRANSITION = "transition-[opacity,translate] ease-hale motion-reduce:transition-none";

// The hero's entrance, from Hale Landing.dc.html: each part fades and rises into place, one after another, when the splash ends.
// Eyebrow 700 ms; the two heading lines slide up out of their own line's mask (800 ms, the second 110 ms later); the sentence, 220 ms
// later; the buttons, 330 ms later; the script line only fades (900 ms, after 700 ms).
describe("HeroStepView", () => {
  const TIMINGS: Array<[HeroStepName, string, string | null]> = [
    ["eyebrow", "duration-700", null],
    ["lineOne", "duration-800", null],
    ["lineTwo", "duration-800", "delay-110"],
    ["paragraph", "duration-800", "delay-220"],
    ["actions", "duration-800", "delay-330"],
    ["script", "duration-900", "delay-700"],
  ];

  it.each(TIMINGS)("%s takes its time and waits its turn", (step, duration, delay) => {
    const markup = view(step, false);

    expect(markup).toContain(duration);
    if (delay) expect(markup).toContain(delay);
    else expect(markup).not.toMatch(/delay-/);
    // The script line only fades, so only its opacity takes time.
    expect(markup).toContain(step === "script" ? "transition-opacity ease-hale motion-reduce:transition-none" : TRANSITION);
  });

  it("is the right kind of element for what it holds", () => {
    expect(view("eyebrow", false)).toMatch(/^<p /);
    expect(view("paragraph", false)).toMatch(/^<p /);
    expect(view("actions", false)).toMatch(/^<div /);
    expect(view("script", false)).toMatch(/^<p /);
  });

  it("starts a little low and invisible, and ends in place and clear", () => {
    expect(view("eyebrow", true)).toContain("opacity-0 translate-y-[14px]");
    expect(view("eyebrow", false)).toContain("opacity-100 translate-y-0");
    expect(view("paragraph", true)).toContain("opacity-0 translate-y-[14px]");
    expect(view("actions", true)).toContain("opacity-0 translate-y-[14px]");
  });

  it("slides a heading line up from below its own line, inside a mask that hides it until then", () => {
    for (const step of ["lineOne", "lineTwo"] as const) {
      const hidden = view(step, true);

      expect(hidden, step).toMatch(/^<span class="block overflow-hidden"><span class="[^"]*translate-y-full[^"]*opacity-0|^<span class="block overflow-hidden"><span class="[^"]*opacity-0[^"]*translate-y-full/);
      expect(view(step, false), step).toContain("translate-y-0");
      expect(view(step, false), step).not.toContain("translate-y-full");
    }
  });

  it("only fades the script line, with no movement", () => {
    expect(view("script", true)).toContain("opacity-0");
    expect(view("script", false)).toContain("opacity-100");
    expect(view("script", true)).not.toContain("translate");
    expect(view("script", false)).not.toContain("translate-y");
  });

  it("keeps the page's own classes on the moving element, and its words", () => {
    const markup = view("paragraph", false, "mt-7 text-[17px]");

    expect(markup).toContain("mt-7 text-[17px]");
    expect(markup).toContain(">words<");
  });
});

describe("HeroStep", () => {
  beforeEach(() => {
    splash = { active: false, played: false };
  });

  it("is in place when there is no splash (and for the server, and before the page runs)", () => {
    expect(renderToStaticMarkup(<HeroStep step="eyebrow">words</HeroStep>)).toContain("opacity-100");
  });

  it("is held back while the splash is up, so that it can enter when the splash goes", () => {
    splash = { active: true, played: false };

    expect(renderToStaticMarkup(<HeroStep step="eyebrow">words</HeroStep>)).toContain("opacity-0");
  });

  it("enters once the splash is over", () => {
    splash = { active: false, played: true };

    expect(renderToStaticMarkup(<HeroStep step="eyebrow">words</HeroStep>)).toContain("opacity-100");
  });
});
