import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { scenePalette } from "@/lib/scene-palette";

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
