import { afterEach, describe, expect, it, vi } from "vitest";

import { canMorph, finishMorph, startMorphNavigation } from "@/lib/view-transition";

// The card-to-product morph (DS-v2-Pictures.dc.html, DS-v2-Motion.dc.html: 520 ms): the card's picture travels into the product page's
// picture. It needs the browser's View Transitions, and it is left out for reduced motion, for a click that is meant to open a new tab
// or window, and anywhere the browser cannot do it: then the link is simply followed.
const plain = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

describe("canMorph", () => {
  const can = { hasViewTransitions: true, reducedMotion: false };

  it("morphs an ordinary click where the browser can and motion is welcome", () => {
    expect(canMorph(can, plain)).toBe(true);
  });

  it("does not morph where the browser has no View Transitions", () => {
    expect(canMorph({ ...can, hasViewTransitions: false }, plain)).toBe(false);
  });

  it("does not morph for someone who asked for reduced motion", () => {
    expect(canMorph({ ...can, reducedMotion: true }, plain)).toBe(false);
  });

  it.each(["metaKey", "ctrlKey", "shiftKey", "altKey"] as const)("leaves a click with %s held to the browser (a new tab or window)", (key) => {
    expect(canMorph(can, { ...plain, [key]: true })).toBe(false);
  });

  it("leaves a middle or right click to the browser", () => {
    expect(canMorph(can, { ...plain, button: 1 })).toBe(false);
    expect(canMorph(can, { ...plain, button: 2 })).toBe(false);
  });
});

describe("startMorphNavigation", () => {
  afterEach(() => {
    finishMorph();
    vi.useRealTimers();
  });

  function setup() {
    const push = vi.fn();
    let update: (() => Promise<void>) | undefined;
    const startViewTransition = vi.fn((callback: () => Promise<void>) => {
      update = callback;
      return { finished: Promise.resolve() };
    });
    return { push, startViewTransition, run: () => update!() };
  }

  it("takes the old snapshot first, then goes to the page inside the transition", () => {
    const { push, startViewTransition, run } = setup();
    const order: string[] = [];
    startMorphNavigation({ push, startViewTransition, beforeSnapshot: () => order.push("class") }, "/shop/4");

    expect(order).toEqual(["class"]);
    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();

    void run();
    expect(push).toHaveBeenCalledWith("/shop/4");
  });

  it("holds the transition until the product page has arrived, and not longer", async () => {
    const { push, startViewTransition, run } = setup();
    startMorphNavigation({ push, startViewTransition, beforeSnapshot: () => {} }, "/shop/4");

    let settled = false;
    const waiting = run().then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);

    finishMorph();
    await waiting;
    expect(settled).toBe(true);
  });

  it("lets go after a couple of seconds if the page never arrives, so the screen is never held", async () => {
    vi.useFakeTimers();
    const { push, startViewTransition, run } = setup();
    startMorphNavigation({ push, startViewTransition, beforeSnapshot: () => {} }, "/shop/4");

    let settled = false;
    const waiting = run().then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(1999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    await waiting;
    expect(settled).toBe(true);
  });

  it("does nothing when a page arrives that no card started", () => {
    expect(() => finishMorph()).not.toThrow();
  });
});
