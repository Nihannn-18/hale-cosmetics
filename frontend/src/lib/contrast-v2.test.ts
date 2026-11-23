import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { designFile } from "./design-v2-source";

// WCAG 2.2 AA asks for 4.5 to 1 for text under 24 px and 3 to 1 for the parts of a control that are not text. This works the ratios
// out from the real v2 values in globals.css, so a token that drifts fails here before axe finds it in the browser. The first
// round's rule (contrast.test.ts, brown at 68 percent) keeps guarding the screens that are not rebuilt yet.
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

type Rgb = [number, number, number];

function colour(name: string): Rgb {
  const match = new RegExp(`--color-${name}:\\s*#([0-9A-Fa-f]{6})`).exec(css);
  if (!match) throw new Error(`No colour token ${name} in globals.css`);
  return hex(match[1]);
}

function hex(value: string): Rgb {
  return [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16)) as Rgb;
}

// "rgba(24, 24, 24, 0.58)" as [24, 24, 24, 0.58]
function rgba(name: string): [number, number, number, number] {
  const match = new RegExp(`${name}:\\s*rgba\\(([^)]+)\\)`).exec(css);
  if (!match) throw new Error(`No rgba value ${name} in globals.css`);
  return match[1].split(",").map(Number) as [number, number, number, number];
}

function luminance([r, g, b]: Rgb): number {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// What a translucent fill looks like over what is behind it.
function over(fill: [number, number, number, number], behind: Rgb): Rgb {
  const [r, g, b, alpha] = fill;
  return [r, g, b].map((channel, index) => channel * alpha + behind[index] * (1 - alpha)) as Rgb;
}

const WHITE: Rgb = [255, 255, 255];

// The image slots are drawn for the design, so the worst case is known: no pixel under a glass surface is lighter than the first or
// darker than the second (DS-v2-Glass.dc.html). The test checks that the design still says so.
const LIGHTEST = hex("EDE9E3");
const DARKEST = hex("1A1713");

describe("the worst-case photograph slots are the design's", () => {
  it("are stated on the Glass page", () => {
    const glassPage = designFile("DS-v2-Glass.dc.html").toUpperCase();

    expect(glassPage).toContain("#EDE9E3");
    expect(glassPage).toContain("#1A1713");
  });
});

describe("text on the light grounds", () => {
  const grounds = ["paper", "paper-2", "paper-3"];

  it.each(grounds)("ink, ink-2 and ink-3 are at least 4.5 to 1 on %s", (ground) => {
    for (const ink of ["ink", "ink-2", "ink-3"]) {
      expect(contrast(colour(ink), colour(ground)), `${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("ink-3 measures what the Foundations page says: 5.33 on white and 4.89 on light grey", () => {
    expect(contrast(colour("ink-3"), colour("paper"))).toBeCloseTo(5.33, 1);
    expect(contrast(colour("ink-3"), colour("paper-3"))).toBeCloseTo(4.89, 1);
  });
});

describe("the status colours", () => {
  const statuses = [
    ["green", "green-tint"],
    ["amber", "amber-tint"],
    ["clay", "clay-tint"],
  ];

  it.each(statuses)("%s is at least 4.5 to 1 on white, on light grey and on its own tint", (ink, tint) => {
    for (const ground of [colour("paper"), colour("paper-3"), colour(tint)]) {
      expect(contrast(colour(ink), ground)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("ink-2, the neutral chip's ink, is at least 4.5 to 1 on light grey", () => {
    expect(contrast(colour("ink-2"), colour("paper-3"))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("text on glass, in the worst case", () => {
  it("white on glass-photo over the lightest slot is at least 4.5 to 1 (the Glass page says 4.95)", () => {
    const ratio = contrast(WHITE, over(rgba("--glass-photo"), LIGHTEST));

    expect(ratio).toBeGreaterThanOrEqual(4.5);
    expect(ratio).toBeCloseTo(4.95, 1);
  });

  it("white on glass-app over the dashboard's near-white surface is at least 4.5 to 1 (the Handover says 5.84)", () => {
    const ratio = contrast(WHITE, over(rgba("--glass-app"), colour("paper-2")));

    expect(ratio).toBeGreaterThanOrEqual(4.5);
    expect(ratio).toBeCloseTo(5.84, 1);
  });

  it("ink on glass-dialog and on glass-badge over the darkest slot is at least 4.5 to 1", () => {
    expect(contrast(colour("ink"), over(rgba("--glass-dialog"), DARKEST))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colour("ink"), over(rgba("--glass-badge"), DARKEST))).toBeGreaterThanOrEqual(4.5);
  });

  it("white on the navigation pill over the hero's photograph, at the top of the landing page, over the lightest slot", () => {
    expect(contrast(WHITE, over(rgba("--glass-photo"), LIGHTEST))).toBeGreaterThanOrEqual(4.5);
  });

  // Over a white page the hero's lighter glass is not enough (white text gets 4.4 to 1), which the accessibility journey found; so over
  // a page the pill is the denser glass, and the quieter links (white at 82 percent) pass over pure white too.
  it("white, and white at 82 percent, on the navigation pill over a pure white page", () => {
    const page: Rgb = [255, 255, 255];
    const pill = over(rgba("--glass-nav"), page);
    const quiet = over([255, 255, 255, 0.82], pill);

    expect(contrast(WHITE, over(rgba("--glass-photo"), page))).toBeLessThan(4.5);
    expect(contrast(WHITE, pill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(quiet, pill)).toBeGreaterThanOrEqual(4.5);
  });

  it("white on the lens over the dark side menu is at least 4.5 to 1", () => {
    expect(contrast(WHITE, over(rgba("--glass-lens"), colour("menu")))).toBeGreaterThanOrEqual(4.5);
  });
});

// The owner's sign in card (Admin-v2-SignIn, the Handover's table): its text is measured on the glass over the brightest graded pixel of the fern
// photograph, which makes the plate #51534F. The washes are the board's: clay at 30 percent and amber at 34 percent over that plate.
describe("the owner's sign in card, on the glass over the brightest fern pixel", () => {
  const plate = hex("51534F");
  const wash = (token: Rgb, alpha: number): Rgb => over([...token, alpha], plate);

  it("is what the glass makes of the brightest graded fern pixel", () => {
    // The Handover's own plate is the glass over a pixel no lighter than this one, so it can only be darker than the glass over LIGHTEST.
    expect(luminance(plate)).toBeLessThan(luminance(over(rgba("--glass-photo"), LIGHTEST)));
  });

  it("holds white, and white at 80, 76 and 74 percent (the labels, the line under the heading, the foot note)", () => {
    expect(contrast(WHITE, plate)).toBeGreaterThanOrEqual(4.5);
    for (const alpha of [0.8, 0.76, 0.74]) expect(contrast(over([255, 255, 255, alpha], plate), plate), String(alpha)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(over([255, 255, 255, 0.74], plate), plate)).toBeCloseTo(5.15, 1);
    expect(contrast(WHITE, plate)).toBeCloseTo(7.78, 1);
  });

  it("holds the field error's pale clay on the glass (the Handover says 5.32)", () => {
    expect(contrast(colour("clay-glass"), plate)).toBeCloseTo(5.32, 1);
  });

  it("holds the wrong-details message's pale clay on its clay wash (5.96) and the throttle message's pale amber on its amber wash (6.03)", () => {
    expect(contrast(colour("clay-wash-ink"), wash(colour("clay"), 0.3))).toBeCloseTo(5.96, 1);
    expect(contrast(colour("amber-wash-ink"), wash(colour("amber"), 0.34))).toBeCloseTo(6.03, 1);
  });

  it("holds the underline of a field in error at 3 to 1, because it is not text", () => {
    expect(contrast(colour("clay-soft"), plate)).toBeGreaterThanOrEqual(3);
  });

  it("holds the messages' own icons, which are not text, at 3 to 1 on their washes", () => {
    expect(contrast(colour("clay-glass"), wash(colour("clay"), 0.3))).toBeGreaterThanOrEqual(3);
    expect(contrast(colour("amber-glass"), wash(colour("amber"), 0.34))).toBeGreaterThanOrEqual(3);
  });
});

describe("the opaque fallbacks that replace glass", () => {
  it("keep white text at 4.5 to 1 or better on the dark ones, over the lightest slot", () => {
    for (const name of ["--glass-photo-off", "--glass-app-off"]) {
      expect(contrast(WHITE, over(rgba(name), LIGHTEST)), name).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keep ink text at 4.5 to 1 or better on the light ones, over the darkest slot", () => {
    for (const name of ["--glass-dialog-off", "--glass-badge-off"]) {
      expect(contrast(colour("ink"), over(rgba(name), DARKEST)), name).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("the focus ring and other parts that are not text", () => {
  it("is an ink ring inside a white halo, and the two are at least 3 to 1 apart, so one ring reads on any ground", () => {
    expect(contrast(colour("ink"), WHITE)).toBeGreaterThanOrEqual(3);
  });

  it("keeps the owner sign-in's field underline (clay-soft) at 3 to 1 on its glass over the darkest slot", () => {
    expect(contrast(colour("clay-soft"), over(rgba("--glass-photo"), DARKEST))).toBeGreaterThanOrEqual(3);
  });

  it("allows ink-off only for inactive controls: it is below 4.5 to 1 on purpose, and the design always gives such a control a word", () => {
    expect(contrast(colour("ink-off"), colour("paper-2"))).toBeLessThan(4.5);
  });
});

// The dashboard's fern green (globals.css, decided with the developer on 2026-11-23): text in fern is 4.5 to 1 on every light ground and on its own
// tint, white text on fern is too, and the second series of a chart is 3 to 1 on white (graphics) and is told from the first by its lightness.
describe("the dashboard's fern green", () => {
  it.each(["paper", "paper-2", "paper-3", "fern-tint"])("fern text is at least 4.5 to 1 on %s", (ground) => {
    expect(contrast(colour("fern"), colour(ground))).toBeGreaterThanOrEqual(4.5);
  });

  it("makes white text on a fern fill at least 4.5 to 1", () => {
    expect(contrast(WHITE, colour("fern"))).toBeGreaterThanOrEqual(4.5);
  });

  it("makes the second series at least 3 to 1 on white and on the light grey ground", () => {
    expect(contrast(colour("fern-2"), WHITE)).toBeGreaterThanOrEqual(3);
    expect(contrast(colour("fern-2"), colour("paper-2"))).toBeGreaterThanOrEqual(3);
  });

  it("tells the two series apart by lightness, at least 1.5 to 1, so a stacked bar reads without colour", () => {
    expect(contrast(colour("fern"), colour("fern-2"))).toBeGreaterThanOrEqual(1.5);
  });

  it("keeps fern a green and clearly not the status green: a different, darker, greyer colour", () => {
    expect(colour("fern")).not.toEqual(colour("green"));
    expect(luminance(colour("fern"))).toBeLessThan(luminance(colour("green")));
  });
});
