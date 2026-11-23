import { describe, expect, it } from "vitest";

import { SPLASH_LOOK_Y, SPLASH_RIPPLE_SIZE, cameraScale, dropperPose, introPose, splashDrop } from "@/lib/scene-motion";
import { END_AT_MS, OPEN_AT_MS } from "@/lib/splash";

// The numbers are the splash sequence in the design's hale-scene.js: the bottle turns, the camera eases in,
// the dropper lifts, and a drop forms, falls and ripples. The splash plays it once.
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

// The ripple spreads as wide as the design draws it, and the camera looks where the design looks.
describe("the splash's framing", () => {
  it("has the design's ripple width (5.4) and look-at height (1.5)", () => {
    expect(SPLASH_RIPPLE_SIZE).toBe(5.4);
    expect(SPLASH_LOOK_Y).toBe(1.5);
  });
});
