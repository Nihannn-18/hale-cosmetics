import { describe, expect, it } from "vitest";

import { nextNavState, type NavState } from "@/lib/nav-scroll";

// The navigation pill (DS-v2-Motion.dc.html, "Scroll"): it condenses once the page has scrolled, hides when the person scrolls down and
// comes back when they scroll up. The thresholds are the landing board's: condensed past 80 px, hidden only when scrolling down past 220 px.
const top: NavState = { scrolled: false, hidden: false };

describe("nextNavState", () => {
  it("leaves the pill alone at the top of the page", () => {
    expect(nextNavState(top, 0, 0)).toEqual(top);
  });

  it("condenses it once the page has scrolled past 80 px, and not before", () => {
    expect(nextNavState(top, 80, 70).scrolled).toBe(false);
    expect(nextNavState(top, 81, 70).scrolled).toBe(true);
  });

  it("goes back to full size at the top again", () => {
    expect(nextNavState({ scrolled: true, hidden: false }, 10, 90).scrolled).toBe(false);
  });

  it("hides it when scrolling down past 220 px", () => {
    expect(nextNavState({ scrolled: true, hidden: false }, 300, 240).hidden).toBe(true);
  });

  it("does not hide it while still near the top, even scrolling down", () => {
    expect(nextNavState({ scrolled: true, hidden: false }, 200, 150).hidden).toBe(false);
  });

  it("ignores a few pixels of jitter in either direction", () => {
    const hidden: NavState = { scrolled: true, hidden: true };

    expect(nextNavState({ scrolled: true, hidden: false }, 304, 300).hidden).toBe(false);
    expect(nextNavState(hidden, 296, 300).hidden).toBe(true);
  });

  it("brings it back as soon as the person scrolls up", () => {
    expect(nextNavState({ scrolled: true, hidden: true }, 290, 300).hidden).toBe(false);
  });

  it("keeps it where it is while the person is not moving", () => {
    expect(nextNavState({ scrolled: true, hidden: true }, 400, 400).hidden).toBe(true);
  });

  it("never hides it for someone who has asked for reduced motion", () => {
    expect(nextNavState({ scrolled: true, hidden: false }, 600, 400, false).hidden).toBe(false);
  });
});
