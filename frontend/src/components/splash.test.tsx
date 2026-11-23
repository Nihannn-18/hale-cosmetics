import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { SceneCanvas } from "@/components/scene-canvas";
import { SplashView } from "@/components/splash";
import type { SplashPhase } from "@/lib/splash";
import { findAll } from "@/lib/test-tree";

const html = (phase: SplashPhase, onSkip = () => {}) => renderToStaticMarkup(<SplashView phase={phase} onSkip={onSkip} />);
const half = (markup: string, side: "left" | "right") => markup.match(new RegExp(`<div data-splash-half="${side}"[^>]*>`))?.[0] ?? "";

const LOGO_HIDDEN = "[clip-path:inset(0_100%_0_0)]";
const LOGO_DRAWN = "[clip-path:inset(0_0%_0_0)]";

// The v2 splash (Public-v2-Landing-1440.dc.html, DS-v2-Motion.dc.html): a graphite cover over the whole page with the 3D bottle, the white
// logo drawn in from the left at 2.1 s, and then the cover splitting from the middle: two halves slide apart over 900 ms while the bottle
// and the logo fade out in 320 ms, and the hero arrives beneath. It is decoration for the eye, so a screen reader skips it, and a click or
// any key skips it.
describe("SplashView", () => {
  it("covers the whole page, above everything, and is hidden from a screen reader", () => {
    const markup = html("cover");

    expect(markup).toContain('id="hale-splash"');
    expect(markup).toContain("fixed inset-0");
    expect(markup).toContain("z-200");
    expect(markup).toContain('aria-hidden="true"');
  });

  it("is two graphite halves, each half the width, one on each side", () => {
    const markup = html("cover");

    for (const [side, edge] of [["left", " left-0"], ["right", " right-0"]] as const) {
      const one = half(markup, side);

      expect(one, side).toContain("absolute inset-y-0");
      expect(one, side).toContain("w-1/2");
      expect(one, side).toContain("bg-graphite");
      expect(one, side).toContain(edge);
    }
  });

  it("is closed over the page while the bottle plays, with the logo not yet drawn", () => {
    const markup = html("cover");

    expect(half(markup, "left")).toContain("translate-x-0");
    expect(half(markup, "right")).toContain("translate-x-0");
    expect(markup).not.toContain("101%");
    expect(markup).toMatch(/data-splash-stage[^>]*opacity-100/);
    expect(markup).toContain(LOGO_HIDDEN);
  });

  it("draws the logo in from the left at the second phase, while still closed", () => {
    const markup = html("logo");

    expect(markup).toContain(LOGO_DRAWN);
    expect(markup).not.toContain(LOGO_HIDDEN);
    expect(half(markup, "left")).toContain("translate-x-0");
  });

  it("splits from the middle in the last phases: the halves slide off the page and the bottle and logo fade out", () => {
    for (const phase of ["opening", "done"] as const) {
      const markup = html(phase);

      expect(half(markup, "left"), phase).toContain("-translate-x-[101%]");
      expect(half(markup, "right"), phase).toContain(" translate-x-[101%]");
      expect(markup, phase).toMatch(/data-splash-stage[^>]*opacity-0/);
      expect(markup, phase).toContain(LOGO_DRAWN);
    }
  });

  it("slides the halves for 900 ms on the symmetrical curve, and fades the middle in 320 ms, and does not move for reduced motion", () => {
    const markup = html("cover");

    for (const side of ["left", "right"] as const) {
      expect(half(markup, side)).toContain("transition-transform duration-900 ease-inout motion-reduce:transition-none");
    }
    expect(markup).toMatch(/data-splash-stage[^>]*transition-opacity duration-\(--t-move\) ease-inout motion-reduce:transition-none/);
  });

  it("draws the logo in with 900 ms on the board's curve, and not at all for reduced motion", () => {
    const tree = SplashView({ phase: "cover", onSkip: () => {} });
    const [reveal] = findAll(tree, (element) => String(element.props.className ?? "").includes("overflow-hidden") && element.props.id !== "hale-splash");

    expect(reveal.props.className).toContain("transition-[clip-path] duration-900 ease-hale motion-reduce:transition-none");
  });

  it("shows the owner's white logo file, 260 px wide, near the bottom, as decoration with no words of its own", () => {
    const tree = SplashView({ phase: "cover", onSkip: () => {} });
    const [logo] = findAll(tree, (element) => element.props.src === "/logo-white.png");
    const [place] = findAll(tree, (element) => String(element.props.className ?? "").includes("bottom-[17%]"));

    expect(logo.props).toMatchObject({ alt: "", width: 368, height: 138 });
    expect(logo.props.className).toContain("w-[260px]");
    expect(place).toBeDefined();
  });

  it("has no caption and none of the first round's sand, espresso or capitals (the board draws the bottle and the logo only)", () => {
    const markup = html("cover");

    expect(markup).not.toContain("Click or press any key to skip");
    expect(markup).not.toMatch(/sand-|espresso|uppercase|tracking-/);
  });

  it("holds the 3D bottle in the middle layer, which is only for the eye, and which does not catch the pointer", () => {
    const tree = SplashView({ phase: "cover", onSkip: () => {} });
    const scenes = findAll(tree, (element) => element.type === SceneCanvas);

    expect(scenes).toHaveLength(1);
    // It is the splash's own scene (the design's framing and drop), and it takes nothing that would make it another.
    expect(scenes[0].props).toEqual({});
    expect(html("cover")).toMatch(/data-splash-stage[^>]*pointer-events-none/);
  });

  it("skips when it is clicked", () => {
    const onSkip = vi.fn();
    const tree = SplashView({ phase: "cover", onSkip });
    const [root] = findAll(tree, (element) => element.props.id === "hale-splash");

    (root.props.onClick as () => void)();

    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it("shows the pointer, as the design does, because pressing it does something", () => {
    expect(html("cover")).toContain("cursor-pointer");
  });
});
