import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

// The product plate is drawn in code, so its colours live in product-plate.css as variables (no hex
// values in components). These tests read ProductPlate.dc.html from the approved design and check
// that the stylesheet uses the same colours.
const design = readFileSync(
  new URL("../../../design/claude-design/Landing page with 3D splash/ProductPlate.dc.html", import.meta.url),
  "utf8",
);
const css = readFileSync(new URL("../components/product-plate.css", import.meta.url), "utf8");

const designHexes = new Set([...design.matchAll(/#[0-9A-Fa-f]{6}\b/g)].map((m) => m[0].toUpperCase()));

describe("product-plate.css matches ProductPlate.dc.html", () => {
  it("finds colours in both files", () => {
    expect(designHexes.size).toBeGreaterThan(20);
    expect([...css.matchAll(/#[0-9A-Fa-f]{6}\b/g)].length).toBeGreaterThan(20);
  });

  it("uses only colours that the design draws with", () => {
    const stray = [...css.matchAll(/#[0-9A-Fa-f]{6}\b/g)]
      .map((m) => m[0].toUpperCase())
      .filter((hex) => !designHexes.has(hex));

    expect(stray).toEqual([]);
  });

  it("uses every colour the design draws with", () => {
    const used = new Set([...css.matchAll(/#[0-9A-Fa-f]{6}\b/g)].map((m) => m[0].toUpperCase()));
    const missing = [...designHexes].filter((hex) => !used.has(hex));

    expect(missing).toEqual([]);
  });

  // tones = { sand: ['#F3EBDD', '#EADFCB'], ... } in the design: the top of the frame, then the plinth.
  const tones = [...design.matchAll(/(sand|blush|sage|champagne): \['(#[0-9A-Fa-f]{6})', '(#[0-9A-Fa-f]{6})'\]/g)];

  it("finds the four tones in the design", () => {
    expect(tones.map((m) => m[1])).toEqual(["sand", "blush", "sage", "champagne"]);
  });

  it.each(tones.map((m) => [m[1], m[2], m[3]]))("tone %s is %s over %s", (name, top, base) => {
    const declared = (suffix: string) =>
      css.match(new RegExp(`--plate-ground-${name}-${suffix}:\\s*([^;]+);`))?.[1].trim().toUpperCase();

    expect(declared("top")).toBe(top.toUpperCase());
    expect(declared("base")).toBe(base.toUpperCase());
  });

  it("uses the design's soap bar colours", () => {
    // bars = { charcoal: ['#4A4540', '#241F1B'], kojic: ['#F2E2B4', '#D6BA72'] }, default ['#EADFC9', '#CCB999']
    const bar = (name: string, suffix: string) =>
      css.match(new RegExp(`--plate-bar-${name}-${suffix}:\\s*([^;]+);`))?.[1].trim().toUpperCase();

    expect([bar("charcoal", "a"), bar("charcoal", "b")]).toEqual(["#4A4540", "#241F1B"]);
    expect([bar("kojic", "a"), bar("kojic", "b")]).toEqual(["#F2E2B4", "#D6BA72"]);
    expect([bar("plain", "a"), bar("plain", "b")]).toEqual(["#EADFC9", "#CCB999"]);
  });
});
