import { beforeEach, describe, expect, it, vi } from "vitest";

import { SplashOverlay, SplashView } from "@/components/splash";
import { Splash } from "@/components/splash-gate";
import { findAll } from "@/lib/test-tree";

let seen = false;
vi.mock("next/headers", () => ({ cookies: async () => ({ has: (name: string) => name === "hale-splash-seen" && seen }) }));

// The landing page draws the splash on the server for a visitor who has not seen it this session (the cookie says), so the cover is on
// the page from the very first paint and the page never shows for a moment first. A visitor who has seen it gets nothing at all.
describe("Splash", () => {
  beforeEach(() => {
    seen = false;
  });

  it("is the cover, for someone who has not seen it this session", async () => {
    const element = await Splash();

    expect(findAll(element, (child) => child.type === SplashOverlay)).toHaveLength(1);
  });

  it("is nothing at all for someone who has", async () => {
    seen = true;

    expect(await Splash()).toBeNull();
  });

  it("hides the cover before the first paint for someone who has asked for reduced motion, with a small script that runs as the page is read", async () => {
    const element = await Splash();
    const [script] = findAll(element, (child) => child.type === "script");
    const text = (script.props.dangerouslySetInnerHTML as { __html: string }).__html;

    expect(text).toContain("prefers-reduced-motion: reduce");
    expect(text).toContain("hale-splash");
    expect(text).toContain("hidden");
  });

  // The script is run here as the browser would run it, with the page's matchMedia and document stood in.
  function runScript(text: string, reduced: boolean) {
    const cover = { hidden: false };
    const asked: string[] = [];
    const matchMedia = (query: string) => {
      asked.push(query);
      return { matches: reduced && query === "(prefers-reduced-motion: reduce)" };
    };
    const document = { getElementById: (id: string) => (id === "hale-splash" ? cover : null) };

    new Function("matchMedia", "document", text)(matchMedia, document);

    return { cover, asked };
  }

  it("takes the cover away for someone who has asked for reduced motion, and leaves it for everyone else", async () => {
    const element = await Splash();
    const [script] = findAll(element, (child) => child.type === "script");
    const text = (script.props.dangerouslySetInnerHTML as { __html: string }).__html;

    const reduced = runScript(text, true);
    const normal = runScript(text, false);

    expect(reduced.cover.hidden).toBe(true);
    expect(reduced.asked).toEqual(["(prefers-reduced-motion: reduce)"]);
    expect(normal.cover.hidden).toBe(false);
  });

  it("does not stop the page if the browser cannot answer", async () => {
    const element = await Splash();
    const [script] = findAll(element, (child) => child.type === "script");
    const text = (script.props.dangerouslySetInnerHTML as { __html: string }).__html;

    expect(() =>
      new Function("matchMedia", "document", text)(() => {
        throw new Error("no matchMedia");
      }, {}),
    ).not.toThrow();
  });

  it("hides the cover from a browser without JavaScript, which has nothing to take it away (and the cover is no use to it)", async () => {
    const element = await Splash();
    const [noscript] = findAll(element, (child) => child.type === "noscript");
    const [style] = findAll(noscript.props.children as React.ReactNode, (child) => child.type === "style");

    // The rule names the cover's own id (the one the view draws), so it cannot drift away from it.
    const [cover] = findAll(SplashView({ phase: "cover", onSkip: () => {} }), (child) => typeof child.props.id === "string");

    expect(style.props.children).toBe(`#${cover.props.id as string}{display:none}`);
  });

  it("puts the script right after the cover, so the cover is in the page for the script to find, and not yet painted", async () => {
    const element = await Splash();
    const order = findAll(element, (child) => child.type === "script" || child.type === SplashOverlay).map((child) => (child.type === "script" ? "script" : "cover"));

    expect(order).toEqual(["cover", "script"]);
  });
});
