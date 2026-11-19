import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

// WCAG AA asks for a contrast of 4.5 to 1 between normal text and what is behind it (3 to 1 for large text). The designs write
// their quiet text as the dark brown at 45 to 60 percent opacity, which on the ivory ground is only 2.7 to 4.1 to 1 and fails
// (found by the accessibility check in the browser journeys). So the quietest text is 68 percent on a light ground and 60 percent
// on the dark one, which pass with margin. This works the contrast out from the real colours in globals.css, and checks that no
// component writes a lighter text colour than that.
const src = fileURLToPath(new URL("..", import.meta.url));
const css = readFileSync(join(src, "app", "globals.css"), "utf8");

function token(name: string): [number, number, number] {
  const match = new RegExp(`--color-${name}:\\s*#([0-9A-Fa-f]{6})`).exec(css);
  if (!match) throw new Error(`No colour token ${name} in globals.css`);
  const hex = match[1];
  return [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16)) as [number, number, number];
}

function luminance([r, g, b]: [number, number, number]): number {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function contrast(a: [number, number, number], b: [number, number, number]): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// What a colour at some opacity looks like over a background: text at 68 percent is the mix, not the pure colour.
function over(foreground: [number, number, number], background: [number, number, number], opacity: number): [number, number, number] {
  return foreground.map((channel, index) => channel * opacity + background[index] * (1 - opacity)) as [number, number, number];
}

const QUIET_ON_LIGHT = 68;
const QUIET_ON_DARK = 60;

describe("the colours", () => {
  it("measure contrast the way WCAG does (black on white is 21 to 1)", () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(contrast([119, 119, 119], [255, 255, 255])).toBeCloseTo(4.48, 1);
  });

  it("show why the designs' quiet text fails: 45 to 60 percent brown on ivory is below 4.5 to 1", () => {
    const espresso = token("espresso-900");
    const ivory = token("ivory");

    for (const opacity of [0.45, 0.5, 0.55, 0.6]) {
      expect(contrast(over(espresso, ivory, opacity), ivory), `${opacity * 100} percent`).toBeLessThan(4.5);
    }
  });

  it.each(["ivory", "sand-50", "sand-75", "sand-100", "sand-200", "sand-250", "sand-300"])(
    `quiet text (brown at ${QUIET_ON_LIGHT} percent) is at least 4.5 to 1 on %s`,
    (ground) => {
      const background = token(ground);

      expect(contrast(over(token("espresso-900"), background, QUIET_ON_LIGHT / 100), background)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it(`quiet text on the dark footer and band (the light colours at ${QUIET_ON_DARK} percent) is at least 4.5 to 1`, () => {
    const dark = token("espresso-900");

    for (const light of ["on-espresso", "ivory"]) {
      expect(contrast(over(token(light), dark, QUIET_ON_DARK / 100), dark), light).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(["clay-700", "forest-700", "champagne-900", "espresso-600"])("%s as text is at least 4.5 to 1 on ivory", (name) => {
    expect(contrast(token(name), token("ivory"))).toBeGreaterThanOrEqual(4.5);
  });

  it("make champagne-700 good enough for large text (3 to 1) but not for small text (it is 4.4 to 1 on ivory)", () => {
    const ratio = contrast(token("champagne-700"), token("ivory"));

    expect(ratio).toBeGreaterThanOrEqual(3);
    expect(ratio).toBeLessThan(4.5);
  });

  it("explains why champagne-500 is for lines and dots and not for small text: it is below 4.5 to 1 on ivory", () => {
    expect(contrast(token("champagne-500"), token("ivory"))).toBeLessThan(4.5);
  });
});

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

// Quiet text that is allowed to be lighter, because it is not read as text: the letters above the calendar's columns (hidden from a
// screen reader, since every day is named in full), days that cannot be chosen (past days, times that have gone), and the days of the
// neighbouring months in the calendar grid. WCAG does not ask for contrast from disabled controls.
const NOT_READ_AS_TEXT: Record<string, number[]> = {
  "components/calendar-month.tsx": [35],
  "components/date-time-picker.tsx": [28, 35, 40],
};

describe("the components' text colours", () => {
  const files = sourceFiles(src).map((path) => ({ file: relative(src, path), text: readFileSync(path, "utf8") }));

  it("never write brown text lighter than the quiet level on a light ground, except what is not read as text", () => {
    const tooLight: string[] = [];
    for (const { file, text } of files) {
      for (const match of text.matchAll(/(?<![\w:-])text-espresso-900\/(\d+)\b/g)) {
        const opacity = Number(match[1]);
        if (opacity < QUIET_ON_LIGHT && !(NOT_READ_AS_TEXT[file] ?? []).includes(opacity)) tooLight.push(`${file}: ${match[0]}`);
      }
    }

    expect(tooLight).toEqual([]);
  });

  it("never write light text on the dark ground lighter than the quiet level there", () => {
    const tooLight: string[] = [];
    for (const { file, text } of files) {
      for (const match of text.matchAll(/(?<![\w:-])text-(?:on-espresso|ivory)\/(\d+)\b/g)) {
        if (Number(match[1]) < QUIET_ON_DARK) tooLight.push(`${file}: ${match[0]}`);
      }
    }

    expect(tooLight).toEqual([]);
  });

  // champagne-700 is the design's gold for display type: the script line (24 to 28 px), the big 404. Anything smaller, and the colour a
  // link turns on hover or focus, uses champagne-900, which passes.
  const LARGE_TYPE_ONLY = ["components/home-sections.tsx", "components/scene-panel.tsx", "components/not-found-content.tsx"];

  it("use champagne-700 only for large type", () => {
    const small: string[] = [];
    for (const { file, text } of files) {
      if (LARGE_TYPE_ONLY.includes(file)) continue;
      for (const match of text.matchAll(/(?<![\w:-])(?:(?:hover|focus-visible|group-hover|group-focus-visible):)?text-champagne-700\b/g)) small.push(`${file}: ${match[0]}`);
    }

    expect(small).toEqual([]);
  });

  // champagne-500 is the design's gold for lines, dots and borders (it is 2.9 to 1 on ivory: not enough even for large text), and the
  // lighter champagnes are for text on the dark footer. Neither is used as text on a light ground.
  it("do not use the light champagnes as text on a light ground", () => {
    const misused: string[] = [];
    for (const { file, text } of files) {
      for (const match of text.matchAll(/(?<![\w:-])text-champagne-(?:500|300|100)\b/g)) {
        const onDark = file === "components/site-footer.tsx" && match[0] === "text-champagne-300";
        if (!onDark) misused.push(`${file}: ${match[0]}`);
      }
      for (const match of text.matchAll(/(?<![\w-])(?:hover|focus-visible):text-champagne-(?:500|300|100)\b/g)) {
        if (file !== "components/site-footer.tsx") misused.push(`${file}: ${match[0]}`);
      }
    }

    expect(misused).toEqual([]);
  });

  it("find the files to check", () => {
    expect(files.length).toBeGreaterThan(50);
  });
});
