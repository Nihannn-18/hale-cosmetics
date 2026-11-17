import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

// The approved design is the source of truth. These tests read the Design System file in
// design/claude-design/ and check that globals.css declares the same values.
const designSystem = readFileSync(
  new URL("../../../design/claude-design/Landing page with 3D splash/Hale Design System.dc.html", import.meta.url),
  "utf8",
);
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function declared(name: string): string | undefined {
  const match = css.match(new RegExp(`${name}:\\s*([^;]+);`));
  return match?.[1].trim().replace(/\s+/g, " ");
}

function findAll(pattern: RegExp): RegExpExecArray[] {
  return [...designSystem.matchAll(pattern)];
}

describe("design tokens match the Design System file", () => {
  const colours = findAll(/token: 'color\.([a-z0-9.]+)', hex: '(#[0-9A-Fa-f]{6})'/g);

  it("finds the 12 documented colours in the design file", () => {
    expect(colours).toHaveLength(12);
  });

  it.each(colours.map((m) => [m[1].replaceAll(".", "-"), m[2]]))("colour %s is %s", (name, hex) => {
    expect(declared(`--color-${name}`)?.toUpperCase()).toBe(hex.toUpperCase());
  });

  const radii = findAll(/token: 'radius\.(sm|md|lg|full)[^']*', px: '(\d+px)'/g);

  it("finds the 4 radii in the design file", () => {
    expect(radii).toHaveLength(4);
  });

  it.each(radii.map((m) => [m[1], m[2]]))("radius %s is %s", (name, px) => {
    expect(declared(`--radius-${name}`)).toBe(px);
  });

  const motion = findAll(/token: 'motion\.([a-z]+)', use: '[^']*', value: '(\d+ms)/g);

  it("finds the 6 motion durations in the design file", () => {
    expect(motion).toHaveLength(6);
  });

  it.each(motion.map((m) => [m[1], m[2]]))("duration motion.%s is %s", (name, ms) => {
    expect(declared(`--motion-${name}`)).toBe(ms);
  });

  it("uses the design's easing curve", () => {
    expect(designSystem).toContain("cubic-bezier(0.22, 1, 0.36, 1)");
    expect(declared("--ease-hale")).toBe("cubic-bezier(0.22, 1, 0.36, 1)");
  });

  const sizes = findAll(/token: 'text\.([a-z0-9]+)', spec: '[^']*?\/ (\d+)/g);

  it("finds the 8 type sizes in the design file", () => {
    expect(sizes).toHaveLength(8);
  });

  it.each(sizes.map((m) => [m[1], m[2]]))("type size text.%s is %spx", (name, px) => {
    expect(declared(`--text-${name}`)).toBe(`${px}px`);
  });
});

describe("shades the screens use that the token list does not name", () => {
  it.each([
    ["sand-50", "#F6F1E8"],
    ["sand-75", "#F6EEDE"],
    ["sand-200", "#F1E8DA"],
    ["forest-700", "#2F4A3B"],
    ["clay-700", "#8E432F"],
    ["champagne-900", "#7F6128"],
    ["espresso-800", "#44392F"],
    ["champagne-100", "#E6D3A8"],
    ["champagne-300", "#C9A765"],
    ["on-espresso", "#EFE9DF"],
    ["sand-250", "#EDE4D4"],
    ["sand-400", "#E7DAC4"],
    ["sand-500", "#D6C4A8"],
  ])("colour %s is %s", (name, hex) => {
    expect(declared(`--color-${name}`)?.toUpperCase()).toBe(hex);
  });

  // Where the screens use them: the hover colour of the dark button, and the footer's text and gold.
  const landing = readFileSync(
    new URL("../../../design/claude-design/Landing page with 3D splash/Hale Landing.dc.html", import.meta.url),
    "utf8",
  );

  it("takes espresso-800 from the dark button's hover state in the Design System", () => {
    expect(designSystem.toUpperCase()).toContain("#44392F");
  });

  it("takes sand-250 from the active menu item in the Dashboard design", () => {
    const dashboard = readFileSync(
      new URL("../../../design/claude-design/Landing page with 3D splash/Hale Dashboard.dc.html", import.meta.url),
      "utf8",
    );

    expect(dashboard.toUpperCase()).toContain("#EDE4D4");
  });

  it("takes sand-400 and sand-500 from the placeholder panel beside the sign-in form in the Dashboard design", () => {
    const dashboard = readFileSync(
      new URL("../../../design/claude-design/Landing page with 3D splash/Hale Dashboard.dc.html", import.meta.url),
      "utf8",
    ).toUpperCase();

    expect(dashboard).toContain("#E7DAC4");
    expect(dashboard).toContain("#D6C4A8");
  });

  it("takes champagne-100 from the bank details box on the order confirmation in the Public Screens design", () => {
    const publicScreens = readFileSync(
      new URL("../../../design/claude-design/Landing page with 3D splash/Hale Public Screens.dc.html", import.meta.url),
      "utf8",
    );

    expect(publicScreens.toUpperCase()).toContain("#E6D3A8");
  });

  it("takes champagne-300 and on-espresso from the footer in the Landing design", () => {
    expect(landing.toUpperCase()).toContain("#C9A765");
    expect(landing.toUpperCase()).toContain("#EFE9DF");
  });
});

describe("layout tokens from the design", () => {
  it.each([
    ["--breakpoint-sm", "390px"],
    ["--breakpoint-md", "768px"],
    ["--breakpoint-lg", "1024px"],
    ["--breakpoint-xl", "1440px"],
    ["--container-content", "1240px"],
  ])("%s is %s", (name, value) => {
    expect(declared(name)).toBe(value);
  });
});
