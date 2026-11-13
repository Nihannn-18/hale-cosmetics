import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

// The owner sign-in panel drifts very slowly. That is the only ambient (not caused by a click or a scroll) motion
// on the owner's pages, and it stops when someone asks for reduced motion.
describe("ambient drift in globals.css", () => {
  it("defines a drift animation that loops slowly and eases with the design's curve", () => {
    expect(css).toMatch(/@keyframes hale-drift\s*\{/);
    expect(css).toMatch(/\.drift\s*\{[^}]*animation:\s*hale-drift\s+\d{2}s var\(--ease-hale\) infinite alternate/);
  });

  it("is switched off for people who ask for reduced motion", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{[^@]*\.drift\s*\{\s*animation:\s*none;?\s*\}/);
  });
});
