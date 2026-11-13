import { describe, expect, it } from "vitest";

import { DROP_PERIOD, DROP_START, cameraScale, dropCycle, dropperPose, introPose } from "@/lib/scene-motion";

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
