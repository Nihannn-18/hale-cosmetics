// The timing of the 3D bottle, as plain functions of time so it can be tested without a graphics card.
// The numbers are the splash sequence in the design's hale-scene.js. The panel plays that intro once and then
// loops the drop, which forms at the dropper's tip, falls, and ripples on the surface.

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

// Seconds between one drop starting to swell and the next. Calmer than the splash: a drop every 6 seconds.
export const DROP_PERIOD = 6;

// The first drop waits until the dropper has finished lifting (at 1.75 seconds).
export const DROP_START = 1.75;

export type DropState = {
  visible: boolean;
  // 0 to 1 while the drop swells at the tip.
  form: number;
  // 0 to 1 while it falls to the surface.
  fall: number;
  // 0 to 1 while the ripple spreads.
  ripple: number;
};

// `t` is seconds since the first drop started to swell (before that, there is nothing to show).
export function dropCycle(t: number): DropState {
  if (t <= 0) return { visible: false, form: 0, fall: 0, ripple: 0 };

  const u = t % DROP_PERIOD;
  const form = seg(u, 0, 1.4);
  const fall = seg(u, 1.4, 1.85);
  const ripple = seg(u, 1.85, 3.4);
  return { visible: form > 0 && fall < 1, form, fall, ripple };
}

// The splash plays one drop with the design's own timing (seconds since the scene started): it swells from 1.6 to 1.9, falls until
// 2.32 and the ripple spreads from 2.3 to 3.2. It does not repeat; after 3.2 seconds there is nothing to draw.
export function splashDrop(t: number): DropState {
  const form = seg(t, 1.6, 1.9);
  const fall = seg(t, 1.9, 2.32);
  const ripple = seg(t, 2.3, 3.2);
  return { visible: form > 0 && fall < 1, form, fall, ripple };
}

// The drop's own clock for `dropCycle`. The hero waits for the dropper to finish lifting before its first drop. When the splash has
// already lifted it, the first drop starts at once: counted from the intro's end, the hero would begin in the middle of a ripple.
export function dropClock(elapsedSeconds: number, skipIntro: boolean): number {
  return skipIntro ? elapsedSeconds : elapsedSeconds - DROP_START;
}

// How wide the ripple spreads (a scale of the ring): the design's 5.4 in the splash, a calmer 3.2 in the hero.
export const SPLASH_RIPPLE_SIZE = 5.4;
export const HERO_RIPPLE_SIZE = 3.2;

export function rippleSize(inSplash: boolean): number {
  return inSplash ? SPLASH_RIPPLE_SIZE : HERO_RIPPLE_SIZE;
}

// A frame narrower than 1.35 (width over height) pulls the camera back so the tall bottle still fits.
export function cameraScale(aspect: number): number {
  return aspect < 1.35 ? 1 + (1.35 - aspect) * 0.6 : 1;
}

// The intro (the bottle turning, the camera easing in, the dropper lifting) is over by 3.4 seconds. This is a little longer.
export const INTRO_SECONDS = 4;

// The height the camera looks at. The design looks at 1.5 in the splash, which puts the bottle low in the frame under the logo.
// The hero looks a little lower (1.3), so the bottle sits higher and the script line under it never crosses the bottle's base
// on a short panel.
export const HERO_LOOK_Y = 1.3;
export const SPLASH_LOOK_Y = 1.5;

export function lookAtY(inSplash: boolean): number {
  return inSplash ? SPLASH_LOOK_Y : HERO_LOOK_Y;
}

// The time the scene's motion is worked out from: the seconds since it started, or, when the splash has already played the intro,
// those seconds counted from where the intro ends, so the hero begins settled instead of turning and lifting a second time.
export function sceneTime(elapsedSeconds: number, skipIntro: boolean): number {
  return elapsedSeconds + (skipIntro ? INTRO_SECONDS : 0);
}
