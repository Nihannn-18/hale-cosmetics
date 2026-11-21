import { describe, expect, it } from "vitest";

import {
  DROP_PERIOD,
  DROP_START,
  HERO_LOOK_Y,
  HERO_RIPPLE_SIZE,
  INTRO_SECONDS,
  SPLASH_LOOK_Y,
  SPLASH_RIPPLE_SIZE,
  cameraScale,
  dropClock,
  dropCycle,
  dropperPose,
  introPose,
  lookAtY,
  rippleSize,
  sceneTime,
  splashDrop,
} from "@/lib/scene-motion";
import { END_AT_MS, OPEN_AT_MS } from "@/lib/splash";

// The numbers are the splash sequence in the design's hale-scene.js: the bottle turns, the camera eases in,
// the dropper lifts, and a drop forms, falls and ripples. The panel plays the intro once, then loops the drop.
describe("introPose", () => {
  it("starts with the bottle turned away, the camera far back and the dropper seated", () => {
    expect(introPose(0)).toEqual({ bottleRotation: -0.95, cameraZ: 7.4, cameraY: 1.9, lift: 0 });
  });

  it("ends with the bottle turned, the camera close and the dropper fully lifted", () => {
    const end = introPose(10);

    expect(end.bottleRotation).toBeCloseTo(0.67, 5);
    expect(end.cameraZ).toBeCloseTo(6.5, 5);
    expect(end.cameraY).toBeCloseTo(1.6, 5);
    expect(end.lift).toBe(1);
  });

  it("lifts the dropper only between 0.85 and 1.75 seconds", () => {
    expect(introPose(0.85).lift).toBe(0);
    expect(introPose(1.3).lift).toBeGreaterThan(0);
    expect(introPose(1.3).lift).toBeLessThan(1);
    expect(introPose(1.75).lift).toBe(1);
  });

  it("only ever turns the bottle forward and moves the camera in", () => {
    let previous = introPose(0);
    for (let t = 0.1; t <= 3.5; t += 0.1) {
      const now = introPose(t);
      expect(now.bottleRotation).toBeGreaterThanOrEqual(previous.bottleRotation);
      expect(now.cameraZ).toBeLessThanOrEqual(previous.cameraZ);
      previous = now;
    }
  });
});

describe("dropperPose", () => {
  it("sits in the bottle at rest", () => {
    const rest = dropperPose(0);

    expect(rest.x).toBe(0);
    expect(rest.y).toBe(1.45);
    expect(rest.rotationZ).toBeCloseTo(0, 5);
  });

  it("floats up and to the side, tilted a little, when lifted", () => {
    const lifted = dropperPose(1);

    expect(lifted.y).toBeCloseTo(2.57, 5);
    expect(lifted.x).toBeCloseTo(0.92, 5);
    expect(lifted.rotationZ).toBeCloseTo(-0.1, 5);
  });
});

describe("dropCycle", () => {
  it("shows no drop before the cycle starts", () => {
    expect(dropCycle(-1)).toEqual({ visible: false, form: 0, fall: 0, ripple: 0 });
    expect(dropCycle(0)).toEqual({ visible: false, form: 0, fall: 0, ripple: 0 });
  });

  it("swells at the tip first, then falls, then ripples", () => {
    const swelling = dropCycle(0.7);
    expect(swelling.visible).toBe(true);
    expect(swelling.form).toBeGreaterThan(0);
    expect(swelling.form).toBeLessThan(1);
    expect(swelling.fall).toBe(0);

    const falling = dropCycle(1.6);
    expect(falling.visible).toBe(true);
    expect(falling.form).toBe(1);
    expect(falling.fall).toBeGreaterThan(0);
    expect(falling.fall).toBeLessThan(1);
    expect(falling.ripple).toBe(0);

    const rippling = dropCycle(2.5);
    expect(rippling.visible).toBe(false);
    expect(rippling.fall).toBe(1);
    expect(rippling.ripple).toBeGreaterThan(0);
    expect(rippling.ripple).toBeLessThan(1);
  });

  it("rests, with no drop and no ripple, before the next one", () => {
    expect(dropCycle(DROP_PERIOD - 0.5)).toEqual({ visible: false, form: 1, fall: 1, ripple: 1 });
  });

  it("repeats every period", () => {
    // Adding a whole period changes the last decimals of the time, so the fractions are compared closely.
    for (const [later, earlier] of [
      [DROP_PERIOD + 0.7, 0.7],
      [DROP_PERIOD * 3 + 1.6, 1.6],
      [DROP_PERIOD * 2 + 2.5, 2.5],
    ]) {
      const a = dropCycle(later);
      const b = dropCycle(earlier);
      expect(a.visible).toBe(b.visible);
      expect(a.form).toBeCloseTo(b.form, 6);
      expect(a.fall).toBeCloseTo(b.fall, 6);
      expect(a.ripple).toBeCloseTo(b.ripple, 6);
    }
  });

  it("waits for the dropper to finish lifting before the first drop", () => {
    expect(DROP_START).toBeGreaterThanOrEqual(1.75);
  });
});

describe("cameraScale", () => {
  it("leaves a wide frame alone", () => {
    expect(cameraScale(1.5)).toBe(1);
    expect(cameraScale(1.35)).toBe(1);
  });

  it("pulls the camera back for a frame narrower than 1.35 so the bottle still fits", () => {
    expect(cameraScale(1)).toBeCloseTo(1.21, 5);
    expect(cameraScale(0.5)).toBeCloseTo(1.51, 5);
  });

  it("eases in with no jump at 1.35: a frame just under it is pulled back only a little", () => {
    expect(cameraScale(1.3)).toBeCloseTo(1.03, 5);
    expect(cameraScale(1.349)).toBeGreaterThan(1);
    expect(cameraScale(1.349)).toBeLessThan(1.001);
  });
});

// The splash is four seconds long and plays its drop once, with the design's own timing: the drop swells from 1.6 to 1.9 seconds,
// falls until 2.32 and the ripple spreads from 2.3 to 3.2, so the whole thing is over before the cover opens at 3.1 seconds.
describe("splashDrop", () => {
  it("shows no drop before 1.6 seconds", () => {
    expect(splashDrop(0)).toEqual({ visible: false, form: 0, fall: 0, ripple: 0 });
    expect(splashDrop(1.6)).toEqual({ visible: false, form: 0, fall: 0, ripple: 0 });
  });

  it("swells between 1.6 and 1.9 seconds", () => {
    const swelling = splashDrop(1.75);

    expect(swelling.visible).toBe(true);
    expect(swelling.form).toBeCloseTo(0.5, 5);
    expect(swelling.fall).toBe(0);
    expect(splashDrop(1.9).form).toBe(1);
  });

  it("falls between 1.9 and 2.32 seconds", () => {
    const falling = splashDrop(2.11);

    expect(falling.visible).toBe(true);
    expect(falling.form).toBe(1);
    expect(falling.fall).toBeCloseTo(0.5, 5);
    expect(splashDrop(2.32)).toMatchObject({ visible: false, fall: 1 });
  });

  it("spreads the ripple between 2.3 and 3.2 seconds, and then is done for good", () => {
    expect(splashDrop(2.3).ripple).toBe(0);
    expect(splashDrop(2.75).ripple).toBeCloseTo(0.5, 5);
    expect(splashDrop(3.2).ripple).toBe(1);
    expect(splashDrop(4)).toEqual({ visible: false, form: 1, fall: 1, ripple: 1 });
    expect(splashDrop(60)).toEqual({ visible: false, form: 1, fall: 1, ripple: 1 });
  });

  it("is all over soon after the cover starts to open (3.1 seconds), well before the splash ends", () => {
    expect(splashDrop(OPEN_AT_MS / 1000).ripple).toBeLessThan(1);
    expect(splashDrop(3.2).ripple).toBe(1);
    expect(3.2 * 1000).toBeLessThan(END_AT_MS);
  });
});

// The drop's own clock: the hero waits for the dropper before its first drop; after the splash (which has already lifted it),
// the first drop starts at once, because a clock counted from the intro would land in the middle of a ripple that has no
// place to be drawn.
describe("dropClock", () => {
  it("waits for the dropper to lift, normally", () => {
    expect(dropClock(0, false)).toBe(-DROP_START);
    expect(dropClock(DROP_START, false)).toBe(0);
    expect(dropClock(DROP_START + 2, false)).toBeCloseTo(2, 5);
  });

  it("starts a fresh cycle at once when the intro was seen in the splash", () => {
    expect(dropClock(0, true)).toBe(0);
    expect(dropClock(1.2, true)).toBe(1.2);
    expect(dropCycle(dropClock(0, true))).toEqual({ visible: false, form: 0, fall: 0, ripple: 0 });
    expect(dropCycle(dropClock(0.5, true)).ripple).toBe(0);
  });
});

// The ripple spreads wider in the splash (the design's 5.4) than in the hero's calmer cycle (3.2).
describe("rippleSize", () => {
  it("is the design's width in the splash and the hero's own elsewhere", () => {
    expect(SPLASH_RIPPLE_SIZE).toBe(5.4);
    expect(HERO_RIPPLE_SIZE).toBe(3.2);
    expect(rippleSize(true)).toBe(5.4);
    expect(rippleSize(false)).toBe(3.2);
  });
});

// The splash frames the bottle as the design does (looking at 1.5); the hero looks a little lower so its script line stays clear.
describe("lookAtY", () => {
  it("is the design's 1.5 in the splash", () => {
    expect(lookAtY(true)).toBe(1.5);
    expect(SPLASH_LOOK_Y).toBe(1.5);
  });

  it("is lower, 1.3, everywhere else, so the bottle sits higher in the hero panel", () => {
    expect(lookAtY(false)).toBe(1.3);
    expect(HERO_LOOK_Y).toBeLessThan(SPLASH_LOOK_Y);
  });
});

// After the splash has played the intro, the hero's scene starts where the intro ends (it does not turn and lift a second time).
describe("sceneTime", () => {
  it("is the time since the scene started, normally", () => {
    expect(sceneTime(0, false)).toBe(0);
    expect(sceneTime(2.5, false)).toBe(2.5);
  });

  it("starts after the intro when the intro has already been seen", () => {
    expect(sceneTime(0, true)).toBe(INTRO_SECONDS);
    expect(sceneTime(2.5, true)).toBe(2.5 + INTRO_SECONDS);
  });

  it("puts the bottle and the dropper in their settled places right away when the intro is skipped", () => {
    const skipped = introPose(sceneTime(0, true));

    expect(skipped.lift).toBe(1);
    expect(skipped.bottleRotation).toBeCloseTo(introPose(100).bottleRotation, 5);
    expect(skipped.cameraZ).toBeCloseTo(introPose(100).cameraZ, 5);
  });

  it("is long enough to cover every part of the intro (the camera takes 3.4 seconds)", () => {
    expect(INTRO_SECONDS).toBeGreaterThanOrEqual(3.4);
  });
});
