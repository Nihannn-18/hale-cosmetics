// The timing of the 3D bottle, as plain functions of time so it can be tested without a graphics card.
// The numbers are the splash sequence in the design's hale-scene.js: the bottle turns, the camera eases in, the dropper lifts, and one
// drop forms at the dropper's tip, falls, and ripples on the surface. The splash is the only place the scene is drawn.

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

// How far through the span from `from` to `to` we are, from 0 to 1.
export const seg = (t: number, from: number, to: number) => clamp01((t - from) / (to - from));

export const outQuint = (t: number) => 1 - Math.pow(1 - t, 5);
export const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const inQuad = (t: number) => t * t;

export type IntroPose = {
  // Turn of the bottle around its upright axis, in radians.
  bottleRotation: number;
  cameraZ: number;
  cameraY: number;
  // 0 with the dropper seated in the bottle, 1 with it lifted clear.
  lift: number;
};

// `t` is seconds since the scene started.
export function introPose(t: number): IntroPose {
  return {
    bottleRotation: -0.95 + outQuint(seg(t, 0, 2.6)) * 1.62,
    cameraZ: 7.4 - outCubic(seg(t, 0, 3.4)) * 0.9,
    cameraY: 1.9 - outCubic(seg(t, 0, 3.4)) * 0.3,
    lift: outQuint(seg(t, 0.85, 1.75)),
  };
}

export type DropperPose = { x: number; y: number; rotationZ: number };

// Where the dropper is, relative to the bottle, for a lift from 0 (seated) to 1 (lifted clear).
export function dropperPose(lift: number): DropperPose {
  return { x: lift * 0.92, y: 1.45 + lift * 1.12, rotationZ: -lift * 0.1 };
}

export type DropState = {
  visible: boolean;
  // 0 to 1 while the drop swells at the tip.
  form: number;
  // 0 to 1 while it falls to the surface.
  fall: number;
  // 0 to 1 while the ripple spreads.
  ripple: number;
};

// The splash plays one drop with the design's own timing (seconds since the scene started): it swells from 1.6 to 1.9, falls until
// 2.32 and the ripple spreads from 2.3 to 3.2. It does not repeat; after 3.2 seconds there is nothing to draw.
export function splashDrop(t: number): DropState {
  const form = seg(t, 1.6, 1.9);
  const fall = seg(t, 1.9, 2.32);
  const ripple = seg(t, 2.3, 3.2);
  return { visible: form > 0 && fall < 1, form, fall, ripple };
}

// How wide the ripple spreads (a scale of the ring): the design's 5.4.
export const SPLASH_RIPPLE_SIZE = 5.4;

// A frame narrower than 1.35 (width over height) pulls the camera back so the tall bottle still fits.
export function cameraScale(aspect: number): number {
  return aspect < 1.35 ? 1 + (1.35 - aspect) * 0.6 : 1;
}

// The height the camera looks at. The design looks at 1.5, which puts the bottle low in the frame under the logo.
export const SPLASH_LOOK_Y = 1.5;
