import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { SceneCanvas } from "@/components/scene-canvas";
import { SplashView } from "@/components/splash";
import type { SplashPhase } from "@/lib/splash";
import { findAll } from "@/lib/test-tree";

const html = (phase: SplashPhase, onSkip = () => {}) => renderToStaticMarkup(<SplashView phase={phase} onSkip={onSkip} />);

const CLOSED = "[clip-path:inset(0_0_0_0)]";
const SPLIT = "[clip-path:inset(50%_0_50%_0)]";
const LOGO_HIDDEN = "[clip-path:inset(0_100%_0_0)]";
const LOGO_DRAWN = "[clip-path:inset(0_0%_0_0)]";

// The design's splash: a sand screen over the whole page with the 3D bottle, the logo drawn in from the left at 2.1 s, and then the
// screen splitting open from the middle. It is decoration for the eye, so a screen reader skips it, and a click or any key skips it.
describe("SplashView", () => {
  it("covers the whole page in the design's sand, above everything, and is hidden from a screen reader", () => {
    const markup = html("cover");

    expect(markup).toContain('id="hale-splash"');
    expect(markup).toContain("fixed inset-0");
    expect(markup).toContain("z-200");
    expect(markup).toContain("bg-sand-200");
    expect(markup).toContain('aria-hidden="true"');
  });

  it("is closed over the page while the bottle plays, with the logo not yet drawn", () => {
    const markup = html("cover");

    expect(markup).toContain(CLOSED);
    expect(markup).toContain(LOGO_HIDDEN);
    expect(markup).not.toContain(SPLIT);
  });

  it("draws the logo in from the left at the second phase, while still closed", () => {
    const markup = html("logo");

    expect(markup).toContain(LOGO_DRAWN);
    expect(markup).toContain(CLOSED);
    expect(markup).not.toContain(LOGO_HIDDEN);
  });

  it("splits open from the middle in the last phases, with the logo still there", () => {
    for (const phase of ["opening", "done"] as const) {
      const markup = html(phase);

      expect(markup, phase).toContain(SPLIT);
      expect(markup, phase).toContain(LOGO_DRAWN);
      expect(markup, phase).not.toContain(CLOSED);
    }
  });

  it("splits in 900 ms with the design's easing, and does not move for reduced motion", () => {
    const tree = SplashView({ phase: "cover", onSkip: () => {} });
    const [root] = findAll(tree, (element) => element.props.id === "hale-splash");

    expect(root.props.className).toContain("transition-[clip-path] duration-900 ease-hale motion-reduce:transition-none");
  });

  it("draws the logo in with the same 900 ms and easing, and not at all for reduced motion", () => {
    const tree = SplashView({ phase: "cover", onSkip: () => {} });
    const [reveal] = findAll(tree, (element) => String(element.props.className ?? "").includes("overflow-hidden"));

    expect(reveal.props.className).toContain("transition-[clip-path] duration-900 ease-hale motion-reduce:transition-none");
  });

  it("shows the owner's logo file, 240 px wide, near the bottom, as decoration with no words of its own", () => {
    const tree = SplashView({ phase: "cover", onSkip: () => {} });
    const [logo] = findAll(tree, (element) => element.props.src === "/logo.png");
    const [reveal] = findAll(tree, (element) => String(element.props.className ?? "").includes("overflow-hidden"));
    const [place] = findAll(tree, (element) => String(element.props.className ?? "").includes("bottom-[17%]"));

    expect(logo.props).toMatchObject({ alt: "", width: 366, height: 135 });
    expect(logo.props.className).toContain("w-[240px]");
    expect(reveal.props.className).toContain("w-[240px]");
    expect(place).toBeDefined();
  });

  it("says how to skip it, in the design's words, at a level that can be read", () => {
    const markup = html("cover");

    expect(markup).toContain("Click or press any key to skip");
    expect(markup).toMatch(/text-espresso-900\/68[^>]*>Click or press any key to skip/);
  });

  it("holds the 3D bottle in the scene slot, which is only for the eye", () => {
    const tree = SplashView({ phase: "cover", onSkip: () => {} });

    const scenes = findAll(tree, (element) => element.type === SceneCanvas);

    expect(scenes).toHaveLength(1);
    // It is the splash's own scene (the design's framing and drop), and not the hero's.
    expect(scenes[0].props.inSplash).toBe(true);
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
