// "live" animates the 3D bottle. "still" draws it once and stops, which costs almost no battery.
export type SceneMode = "live" | "still";

export type SceneEnvironment = {
  reducedMotion: boolean;
  // Window width in CSS pixels.
  width: number;
  // navigator.hardwareConcurrency; browsers that do not say are treated as capable, as in the design.
  cores: number | undefined;
};

// The rule is the Landing design's (`reduced || lowPower`): a still frame when the person asks for reduced
// motion, on a phone-sized screen (under 560 px) and on a device with 4 or fewer cores.
export function chooseSceneMode({ reducedMotion, width, cores }: SceneEnvironment): SceneMode {
  if (reducedMotion) return "still";
  if (width < 560) return "still";
  if ((cores || 8) <= 4) return "still";
  return "live";
}

// What the page does with a 3D scene: draw it once the browser has chosen how (mode is null until then), but not while the splash is
// up, and without the intro if the splash has just played it. The splash's own flag is passed in (see lib/splash.ts).
export function scenePlan(mode: SceneMode | null, splash: { active: boolean; played: boolean }): { draw: boolean; skipIntro: boolean } {
  return { draw: mode !== null && !splash.active, skipIntro: splash.played };
}
