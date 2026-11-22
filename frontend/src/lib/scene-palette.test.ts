import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { scenePalette, splashPalette } from "@/lib/scene-palette";

// The 3D bottle is the design's own scene. Its colours are material and light colours, not interface colours,
// so they live in one file (scene-palette.ts) and this test checks each one is a colour the design's
// hale-scene.js draws with, so a change in the design must reach the app.
const scene = readFileSync(
  new URL("../../../design/claude-design/Landing page with 3D splash/hale-scene.js", import.meta.url),
  "utf8",
).toLowerCase();

function hex(value: number): string {
  return value.toString(16).padStart(6, "0");
}

describe("scene palette", () => {
  it("has the colours the scene needs", () => {
    expect(Object.keys(scenePalette).sort()).toEqual(
      [
        "amberGlass",
        "backdropBottom",
        "backdropMiddle",
        "backdropTop",
        "fillLight",
        "gold",
        "ground",
        "keyLight",
        "liquid",
        "ripple",
        "rubber",
      ].sort(),
    );
  });

  it.each(Object.entries(scenePalette))("%s is drawn by the design's scene", (_name, value) => {
    const digits = hex(value);
    expect(scene.includes(`0x${digits}`) || scene.includes(`'#${digits}'`)).toBe(true);
  });
});

// The splash's graphite scene (the v2 board's cover): these are not the first-round design's colours, so they are checked against the v2
// token instead, and the wall has to be the cover's own colour where the bottle stands or the scene would show as a box on the cover.
describe("splash palette", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

  it("has a colour for each thing the sand scene colours that the cover's graphite replaces", () => {
    expect(Object.keys(splashPalette).sort()).toEqual(["backdropBottom", "backdropMiddle", "backdropTop", "glow", "ground", "ripple"]);
    for (const key of Object.keys(splashPalette).filter((name) => name !== "glow")) expect(key in scenePalette, key).toBe(true);
  });

  it("has a pool of warm light (red above green above blue) for the amber glass to show, which the sand scene does not need", () => {
    const [red, green, blue] = splashPalette.glow.split(",").map(Number);

    expect(red).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(blue);
    expect("glow" in scenePalette).toBe(false);
  });

  it("has a wall that is the graphite token in the middle, lighter above and darker below", () => {
    const graphite = /--color-graphite:\s*#([0-9a-f]{6})/i.exec(css)?.[1].toLowerCase();

    expect(hex(splashPalette.backdropMiddle)).toBe(graphite);
    expect(splashPalette.backdropTop).toBeGreaterThan(splashPalette.backdropMiddle);
    expect(splashPalette.backdropBottom).toBeLessThan(splashPalette.backdropMiddle);
  });

  it("has a ground between the top and the bottom of the wall, so that it reads as a surface and not as a lit patch, and a ripple lighter than all of them so that it can be seen", () => {
    expect(splashPalette.ground).toBeGreaterThan(splashPalette.backdropBottom);
    expect(splashPalette.ground).toBeLessThanOrEqual(splashPalette.backdropTop);
    expect(splashPalette.ripple).toBeGreaterThan(splashPalette.backdropTop);
  });
});
