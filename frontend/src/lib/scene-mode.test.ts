import { describe, expect, it } from "vitest";

import { chooseSceneMode, scenePlan } from "@/lib/scene-mode";

// The rule comes from the Landing design (Hale Landing.dc.html): the scene is drawn once, not animated, when
// the person asks for reduced motion or the device is low power (4 or fewer cores, or a screen under 560 px).
const roomy = { reducedMotion: false, width: 1280, cores: 8 };

describe("chooseSceneMode", () => {
  it("animates on a roomy, capable screen", () => {
    expect(chooseSceneMode(roomy)).toBe("live");
  });

  it("draws one still frame when the person asks for reduced motion", () => {
    expect(chooseSceneMode({ ...roomy, reducedMotion: true })).toBe("still");
  });

  it("draws one still frame on a phone-sized screen, and animates from 560 px", () => {
    expect(chooseSceneMode({ ...roomy, width: 559 })).toBe("still");
    expect(chooseSceneMode({ ...roomy, width: 560 })).toBe("live");
  });

  it("draws one still frame on a device with 4 or fewer cores, and animates from 5", () => {
    expect(chooseSceneMode({ ...roomy, cores: 4 })).toBe("still");
    expect(chooseSceneMode({ ...roomy, cores: 5 })).toBe("live");
  });

  it("treats an unknown core count as capable, as the design does", () => {
    expect(chooseSceneMode({ ...roomy, cores: undefined })).toBe("live");
    expect(chooseSceneMode({ ...roomy, cores: 0 })).toBe("live");
  });
});

// What the page does with a scene: draw it once the browser has chosen how (live or still), but not while the splash is up (two
// scenes at once is a lot for a phone), and skip the intro if the splash has just played it.
describe("scenePlan", () => {
  it("waits until the browser has chosen how to draw", () => {
    expect(scenePlan(null, { active: false, played: false })).toEqual({ draw: false, skipIntro: false });
  });

  it("draws when the mode is known and no splash is up", () => {
    expect(scenePlan("live", { active: false, played: false })).toEqual({ draw: true, skipIntro: false });
    expect(scenePlan("still", { active: false, played: false })).toEqual({ draw: true, skipIntro: false });
  });

  it("waits while the splash is up", () => {
    expect(scenePlan("live", { active: true, played: false })).toEqual({ draw: false, skipIntro: false });
  });

  it("draws after the splash, without the intro it has just been through", () => {
    expect(scenePlan("live", { active: false, played: true })).toEqual({ draw: true, skipIntro: true });
  });
});
