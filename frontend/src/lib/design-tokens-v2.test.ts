import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { cssBlock, designFile, finalTokens, visibleLines } from "./design-v2-source";

// The v2 designs are the source of truth (design/claude-design-v2/). The Handover page's "Final tokens" tables hold every value as
// the boards use it, the Foundations page holds the type scale, spacing and elevation, and the Motion page holds the durations.
// These tests read those files and check that globals.css declares the same values. no-first-round.test.ts guards the other side: nothing
// of the first round (its colours, fonts and classes) comes back.
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function declared(name: string): string | undefined {
  const match = css.match(new RegExp(`(?:^|[\\s{;])${name}:\\s*([^;]+);`));
  return match?.[1].trim().replace(/\s+/g, " ");
}

// Compare values without caring about spaces or the case of a hex colour.
const squash = (value: string | undefined) => (value ?? "").replace(/\s+/g, "").toUpperCase();
const numbers = (value: string | undefined) => (value ?? "").match(/-?\d+(\.\d+)?/g)?.map(Number);

const tokens = finalTokens();
const handover = new Map(tokens.map((token) => [token.name, token.value]));
const handled = new Set<string>();

function value(name: string): string {
  const found = handover.get(name);
  if (found === undefined) throw new Error(`The Handover has no token ${name}`);
  handled.add(name);
  return found;
}

describe("the Handover's final tokens", () => {
  it("lists 49 tokens, each once", () => {
    expect(tokens).toHaveLength(49);
    expect(new Set(tokens.map((token) => token.name)).size).toBe(49);
  });

  // The Handover's own names are kept where they can be. Two names change because Tailwind's namespaces own them: --line is
  // --color-line-1 and --r-* are --radius-*.
  describe("colour", () => {
    const names: Record<string, string> = {
      "--ink": "--color-ink",
      "--ink-2": "--color-ink-2",
      "--ink-3": "--color-ink-3",
      "--paper": "--color-paper",
      "--paper-2": "--color-paper-2",
      "--paper-3": "--color-paper-3",
      "--line": "--color-line-1",
      "--line-2": "--color-line-2",
      "--clay": "--color-clay",
      "--clay-tint": "--color-clay-tint",
      "--clay-soft": "--color-clay-soft",
      "--amber": "--color-amber",
      "--amber-tint": "--color-amber-tint",
      "--green": "--color-green",
      "--green-tint": "--color-green-tint",
    };

    it.each(Object.entries(names))("%s is declared as %s with the same value", (handoverName, cssName) => {
      expect(squash(declared(cssName))).toBe(squash(value(handoverName)));
    });
  });

  describe("shape, size and spacing", () => {
    const radii: Record<string, string> = {
      "--r-pill": "--radius-pill",
      "--r-glass": "--radius-glass",
      "--r-card": "--radius-card",
      "--r-panel": "--radius-panel",
      "--r-thumb": "--radius-thumb",
      "--r-hair": "--radius-hair",
    };

    it.each(Object.entries(radii))("%s is declared as %s with the same value", (handoverName, cssName) => {
      expect(declared(cssName)).toBe(value(handoverName));
    });

    it.each(["--h-primary", "--h-secondary", "--h-action", "--h-quiet", "--h-pill", "--gutter-public", "--gutter-admin"])(
      "%s is declared with the same value",
      (name) => {
        expect(declared(name)).toBe(value(name));
      },
    );

    // The two rhythms are lists ("20 / 28 / 36 / 48px"). Tailwind's 4 px spacing already gives every step (p-5, p-7, p-9, p-12 and
    // p-3.5, p-4.5), so the tokens are kept as written, for reference, and the numbers are what is compared.
    it.each(["--step", "--step-admin"])("%s lists the same steps", (name) => {
      expect(numbers(declared(name))).toEqual(numbers(value(name)));
    });

    it("--focus is the one focus ring", () => {
      expect(squash(declared("--focus"))).toBe(squash(value("--focus")));
    });
  });

  describe("glass", () => {
    // The Handover writes each recipe as "fill + blur" (rgba(24,24,24,0.58) + blur(18px) saturate(1.1)). globals.css holds the two
    // halves apart: --glass-photo is the fill and --glass-photo-filter is the backdrop filter.
    it.each(["--glass-photo", "--glass-app", "--glass-dialog", "--glass-badge", "--glass-lens"])(
      "%s is the Handover's fill plus its filter",
      (name) => {
        const written = squash(value(name)).replace("+", "");
        expect(squash(declared(name)) + squash(declared(`${name}-filter`))).toBe(written);
      },
    );

    it("--scrim is declared with the same value", () => {
      expect(squash(declared("--scrim"))).toBe(squash(value("--scrim")));
    });

    // "--glass-off: opaque equivalents". Each glass surface that blurs has a nearly opaque fill (the brief asks for about 92 percent
    // and the Glass page's own fallbacks are 0.92 and 0.94) for reduced transparency, no backdrop-filter and the .noglass class.
    it.each(["--glass-photo-off", "--glass-app-off", "--glass-dialog-off", "--glass-badge-off"])(
      "%s is at least 90 percent opaque",
      (name) => {
        handled.add("--glass-off");
        const alpha = numbers(declared(name))?.[3];
        expect(alpha).toBeGreaterThanOrEqual(0.9);
      },
    );
  });

  describe("motion", () => {
    it("--ease is the curve called ease-hale", () => {
      expect(declared("--ease-hale")).toBe(value("--ease"));
    });

    it("--ease-linear is declared", () => {
      expect(declared("--ease-linear")).toBe(value("--ease-linear"));
    });

    it.each(["--t-tap", "--t-state", "--t-move", "--t-morph"])("%s is declared with the same value", (name) => {
      expect(declared(name)).toBe(value(name));
    });

    // "0.01ms, no transform": the duration a reduced-motion visitor gets; "no transform" is for the components to honour.
    it("--reduced is the duration the Handover gives", () => {
      expect(value("--reduced").startsWith(declared("--reduced") ?? "no such token")).toBe(true);
    });
  });

  describe("photographs", () => {
    it.each(["--photo-tone", "--photo-tone-owner"])("%s is declared with the same value", (name) => {
      expect(declared(name)).toBe(value(name));
    });

    it("--photo-ratio is 3 / 4", () => {
      expect(squash(declared("--photo-ratio"))).toBe(squash(value("--photo-ratio")));
    });

    it("--photo-thumb starts with the Handover's 40px", () => {
      expect(value("--photo-thumb").startsWith(declared("--photo-thumb") ?? "no such token")).toBe(true);
    });
  });

  it("covers every token in the Handover, so a token added to the design cannot be missed", () => {
    expect([...handled].sort()).toEqual(tokens.map((token) => token.name).sort());
  });
});

// Neutrals that the boards use and the Handover table does not list. Each one is proved to be in the boards, so none is invented.
describe("neutrals the boards use that the Handover table does not list", () => {
  const boards = [
    "Admin-v2-Core.dc.html",
    "Admin-v2-SignIn.dc.html",
    "Admin-v2-Billing.dc.html",
    "Admin-v2-Catalogue.dc.html",
    "Admin-v2-Materials.dc.html",
    "Public-v2-Shopping.dc.html",
    "Public-v2-Booking.dc.html",
    "Public-v2-Landing-1440.dc.html",
    "DS-v2-Foundations.dc.html",
    "DS-v2-Components.dc.html",
  ]
    .map((file) => designFile(file).toUpperCase())
    .join("\n");

  it.each([
    ["graphite", "#242424", "dark sections, the footer, the splash cover (Foundations lists it)"],
    ["menu", "#1A1A1A", "the dashboard's side menu"],
    ["line-soft", "#EFEFEF", "the hairline inside tables and the skeleton fill"],
    ["ink-off", "#9A9A9A", "an inactive control: a closed day, a taken time (exempt from contrast, and always carries a word)"],
    ["ink-disabled", "#8A8A8A", "the label and text of a disabled button or field (exempt from contrast)"],
    ["ink-faint", "#C4C4C4", "the arrow of a disabled round arrow button (exempt from contrast)"],
    ["paper-glint", "#F7F7F7", "the light band that sweeps across a loading skeleton"],
    ["cream", "#EFE7DA", "the ground of a product frame while its photograph loads"],
    ["cream-glint", "#F8F3EA", "the light band that sweeps across a product frame's cream skeleton"],
    ["clay-glass", "#FFC9C0", "a field's error text and the wrong-details icon on the owner sign in card's glass"],
    ["clay-wash-ink", "#FFD9D3", "the wrong-details and server-error text on the owner sign in card's clay wash"],
    ["amber-glass", "#FFDFA8", "the too-many-attempts icon on the owner sign in card's amber wash"],
    ["amber-wash-ink", "#FFE8C4", "the too-many-attempts text on the owner sign in card's amber wash"],
  ])("colour %s is %s, %s", (name, hex) => {
    expect(squash(declared(`--color-${name}`))).toBe(hex);
    expect(boards).toContain(hex);
  });

  // The lines round the owner sign in card's two washes are drawn in the board as translucent colours, so it is their channels that the boards hold.
  it.each([
    ["clay-glass-line", "#FFA496", "rgba(255,164,150,"],
    ["amber-glass-line", "#FFD68C", "rgba(255,214,140,"],
  ])("colour %s is %s, the colour of %s in the owner sign in card", (name, hex, channels) => {
    expect(squash(declared(`--color-${name}`))).toBe(hex);
    expect(designFile("Admin-v2-SignIn.dc.html")).toContain(channels);
  });

  it("takes the name graphite from the Foundations page", () => {
    expect(designFile("DS-v2-Foundations.dc.html")).toMatch(/graphite/);
  });
});

// The dashboard's accent, decided with the developer on 2026-11-23 after the boards: so the boards do not hold it, and the values are held here.
describe("the dashboard's fern green", () => {
  it.each([
    ["fern", "#2F5240", "text and the first series of a chart"],
    ["fern-2", "#6E8F7A", "the second series of a chart (graphics only)"],
    ["fern-tint", "#E9F1EB", "a wash behind a highlight"],
  ])("colour %s is %s, %s", (name, hex) => {
    expect(squash(declared(`--color-${name}`))).toBe(hex);
  });

  it("is named for the fern photograph of the owner sign in, whose green it is taken from", () => {
    expect(declared("--color-fern")).toBeTruthy();
    expect(designFile("Admin-v2-SignIn.dc.html").toLowerCase()).toContain("fern");
  });
});

describe("the type scale on the Foundations page", () => {
  const rows = visibleLines(designFile("DS-v2-Foundations.dc.html"))
    .map((line) =>
      line.match(
        /^(display|h1|h2|h3|statement|lead|body|small|label|button|numeral|mono) \| (\d+) \/ (\d+) \| (\d+) \/ (\d+) \| (\d+) \| (-?[\d.]+(?:em)?) \|/,
      ),
    )
    .filter((match): match is RegExpMatchArray => match !== null)
    .map((m) => ({
      name: m[1],
      wide: { size: Number(m[2]), line: Number(m[3]) },
      narrow: { size: Number(m[4]), line: Number(m[5]) },
      weight: m[6],
      tracking: m[7],
    }));

  // A line height of 1 or 2 is unitless (the button's "17 / 1").
  const lineHeight = (line: number) => (line <= 3 ? `${line}` : `${line}px`);

  it("has 12 sizes", () => {
    expect(rows.map((row) => row.name)).toEqual([
      "display",
      "h1",
      "h2",
      "h3",
      "statement",
      "lead",
      "body",
      "small",
      "label",
      "button",
      "numeral",
      "mono",
    ]);
  });

  it.each(rows.map((row) => [row.name, row] as const))("t-%s has the sizes, weight and tracking of the design", (name, row) => {
    const block = cssBlock(css, `@utility t-${name} {`);
    expect(block, `no @utility t-${name} in globals.css`).toBeDefined();

    const narrow = (block ?? "").split("@media")[0];
    expect(narrow).toContain(`font-size: ${row.narrow.size}px;`);
    expect(narrow).toContain(`line-height: ${lineHeight(row.narrow.line)};`);
    expect(narrow).toContain(`font-weight: ${row.weight};`);
    expect(narrow).toContain(`letter-spacing: ${row.tracking};`);

    if (row.wide.size !== row.narrow.size || row.wide.line !== row.narrow.line) {
      const wide = (block ?? "").slice((block ?? "").indexOf("@media"));
      expect(wide, `t-${name} has no wide size`).toContain(`font-size: ${row.wide.size}px;`);
      expect(wide).toContain(`line-height: ${lineHeight(row.wide.line)};`);
    }
  });

  it("sets the monospaced face only on t-mono (reference numbers)", () => {
    expect(cssBlock(css, "@utility t-mono {")).toContain("var(--font-ref)");
    expect(cssBlock(css, "@utility t-body {")).not.toContain("font-family");
  });
});

describe("spacing, elevation and layout on the Foundations page", () => {
  const lines = visibleLines(designFile("DS-v2-Foundations.dc.html"));

  it("keeps Tailwind's 4 px spacing, which is the design's scale (s-1 is 4, s-30 is 120)", () => {
    const steps = lines.map((line) => line.match(/^s-(\d+) (\d+)$/)).filter((m): m is RegExpMatchArray => m !== null);

    expect(steps).toHaveLength(15);
    for (const [, step, px] of steps) expect(Number(px)).toBe(Number(step) * 4);
    expect(declared("--spacing")).toBeUndefined();
  });

  it.each(["1", "2", "3"])("--shadow-elev-%s is the design's elevation", (level) => {
    const at = lines.indexOf(`elev-${level}`);
    expect(at).toBeGreaterThan(-1);

    const written = lines[at + 1].split(" — ")[0];
    expect(squash(declared(`--shadow-elev-${level}`))).toBe(squash(written));
  });

  it("has a 1240 px content column and a 24 px page gutter", () => {
    expect(lines).toContain("Content column | 1240 max, centred |");
    expect(lines).toContain("Page gutter | 24 (phone and desktop) |");
    expect(declared("--container-content")).toBe("1240px");
    expect(declared("--gutter-public")).toBe("24px");
  });
});

describe("the Motion page", () => {
  const lines = visibleLines(designFile("DS-v2-Motion.dc.html"));

  it("gives the symmetrical curve for things that slide in and out", () => {
    expect(lines).toContain("ease-inout | cubic-bezier(0.65, 0, 0.35, 1) |");
    expect(declared("--ease-inout")).toBe("cubic-bezier(0.65, 0, 0.35, 1)");
  });

  it.each([
    ["micro", "--motion-micro"],
    ["drawer, dialog", "--motion-slow"],
    ["section reveal", "--motion-reveal"],
    ["hero image settle", "--motion-settle"],
    ["skeleton loop", "--motion-shimmer"],
  ])("the %s duration is %s", (label, name) => {
    const row = lines.find((line) => line.startsWith(`${label} | `));
    const ms = row?.match(/(\d+) ms/)?.[1];

    expect(ms, `no "${label}" row on the Motion page`).toBeDefined();
    expect(declared(name)).toBe(`${ms}ms`);
  });
});

describe("utilities for the tokens", () => {
  it.each([
    ["h-primary", "--h-primary"],
    ["h-secondary", "--h-secondary"],
    ["h-action", "--h-action"],
    ["h-quiet", "--h-quiet"],
    ["h-pill", "--h-pill"],
  ])("%s is the button height %s", (utility, token) => {
    expect(cssBlock(css, `@utility ${utility} {`)).toContain(`height: var(${token});`);
  });

  it("photo-tone grades a stock photograph and photo-owner never grades the owner's", () => {
    expect(cssBlock(css, "@utility photo-tone {")).toContain("filter: var(--photo-tone);");
    expect(cssBlock(css, "@utility photo-owner {")).toContain("filter: var(--photo-tone-owner);");
  });

  // The motion of the controls (DS-v2-Components.dc.html): a press squeezes the button a little, a link draws its underline from the
  // left, a field draws a line from the centre on focus, and an error fades in and rises 4 px. Reduced motion takes the movement away.
  it("press squeezes a control a little when it is pressed (scaleX 0.97, scaleY 0.985, 180 ms) and not for reduced motion", () => {
    const block = cssBlock(css, "@utility press {") ?? "";

    expect(block).toContain("transition: transform 180ms var(--ease-hale);");
    expect(block).toContain("transform: scaleX(0.97) scaleY(0.985);");
    expect(block).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("link-draw draws an underline from the left in 240 ms", () => {
    const block = cssBlock(css, "@utility link-draw {") ?? "";

    expect(block).toContain("transform: scaleX(0);");
    expect(block).toContain("transform-origin: left center;");
    expect(block).toContain("240ms");
    expect(block).toContain("scaleX(1)");
  });

  it("field-line grows a 2 px line from the centre on focus in 320 ms", () => {
    const block = cssBlock(css, "@utility field-line {") ?? "";

    expect(block).toContain("height: 2px;");
    expect(block).toContain("transform: scaleX(0);");
    expect(block).toContain(":focus-within::after");
    expect(block).toContain("var(--t-move)");
  });

  it("animate-rise fades a message in and lifts it 4 px, and only fades for reduced motion", () => {
    const block = cssBlock(css, "@utility animate-rise {") ?? "";

    expect(block).toContain("hale-rise");
    expect(cssBlock(css, "@keyframes hale-rise {")).toContain("translateY(4px)");
    expect(block).toContain("@media (prefers-reduced-motion: reduce)");
  });

  // The overlays and feedback of the design (DS-v2-Components.dc.html): a dialog scales from 0.96 and fades in over 320 ms with the page
  // behind it blurred 6 px, and closing reverses it; the notice's hairline shrinks over its three seconds; a skeleton shimmers for 1900 ms,
  // the one allowed loop; the confirmation tick draws itself in 700 ms and one ring spreads once. Reduced motion takes the movement away.
  it("dialog-pop scales a dialog in from 0.96 with a fade, dims and blurs the page behind it, and reverses on close", () => {
    const block = (cssBlock(css, "@utility dialog-pop {") ?? "").replace(/\s+/g, " ");

    // The dialog rests at 0.96, and starts from 0.96 when it opens, and both are checked.
    expect(block.split("&[open]")[0]).toContain("scale: 0.96;");
    expect(block.split("@starting-style")[1]).toContain("scale: 0.96;");
    expect(block).toContain("@starting-style");
    expect(block).toContain("transition: opacity var(--t-move) var(--ease-hale)");
    expect(block).toContain("display var(--t-move) allow-discrete");
    expect(block).toContain("overlay var(--t-move) allow-discrete");
    expect(block).toContain("&::backdrop");
    expect(block).toContain("rgba(17, 17, 17, 0.38)");
    expect(block).toContain("backdrop-filter: blur(6px);");
    expect(block).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("skeleton shimmers for the Motion page's 1900 ms and holds still for reduced motion", () => {
    const block = cssBlock(css, "@utility skeleton {") ?? "";

    expect(block).toContain("var(--color-line-soft)");
    expect(block).toContain("var(--color-paper-glint)");
    expect(block).toContain("animation: hale-shimmer var(--motion-shimmer) linear infinite;");
    expect(block).toContain("@media (prefers-reduced-motion: reduce)");
    expect(block).toContain("animation: none;");
  });

  it("notice-line shrinks a hairline over three seconds", () => {
    const block = cssBlock(css, "@utility notice-line {") ?? "";

    expect(block).toContain("hale-notice-line 3s linear both");
    expect(cssBlock(css, "@keyframes hale-notice-line {")).toContain("width: 0");
  });

  it("tick-draw draws the confirmation tick in 700 ms and ring-once spreads one ring after 600 ms", () => {
    expect(cssBlock(css, "@utility tick-draw {")).toContain("hale-draw 700ms var(--ease-hale) forwards");
    expect(cssBlock(css, "@utility ring-once {")).toContain("hale-ring 900ms var(--ease-hale) 600ms forwards");
    expect(cssBlock(css, "@keyframes hale-ring {")).toContain("scale(1.5)");
  });

  // The product picture (DS-v2-Components.dc.html, "Product pictures"): its skeleton shimmers in cream, not grey, so it already looks
  // like the set it is loading; and a card's picture morphs into the product page's picture in 520 ms (only a real photograph has
  // anything to morph, so only a photograph carries the name).
  it("skeleton-cream shimmers in cream and holds still for reduced motion", () => {
    const block = cssBlock(css, "@utility skeleton-cream {") ?? "";

    expect(block).toContain("var(--color-cream)");
    expect(block).toContain("var(--color-cream-glint)");
    expect(block).toContain("animation: hale-shimmer var(--motion-shimmer) linear infinite;");
    expect(block).toContain("animation: none;");
  });

  it("product-morph names the picture that travels from a card to the product page, over 520 ms", () => {
    expect(cssBlock(css, "@utility product-morph {")).toContain("view-transition-name: hale-product;");

    const group = cssBlock(css, "::view-transition-group(hale-product) {") ?? "";
    expect(group).toContain("animation-duration: var(--t-morph);");
    expect(group).toContain("animation-timing-function: var(--ease-hale);");
  });

  // The site chrome (Public-v2-Landing-1440.dc.html): the pill is dark glass, denser once the page has scrolled (0.72 and 28 px), with the
  // same fallbacks as every glass surface; a progress line follows the scroll where the browser can; the drawer's lines stagger 70 ms.
  it("glass-nav is dense over a page and the hero's lighter glass only over a photograph at the top, with every fallback", () => {
    const block = (cssBlock(css, "@utility glass-nav {") ?? "").replace(/\s+/g, " ");

    expect(block).toContain("background: var(--glass-nav);");
    expect(block).toContain("backdrop-filter: var(--glass-nav-filter);");
    expect(block).toContain('&[data-photo="true"]:not([data-scrolled="true"]) { background: var(--glass-photo);');
    expect(block).toContain("@media (prefers-reduced-transparency: reduce)");
    expect(block).toContain("@supports not (backdrop-filter: blur(1px))");
    // .noglass takes both looks to the opaque fill.
    expect(block).toContain(':where(.noglass) &, :where(.noglass) &[data-photo="true"]:not([data-scrolled="true"]) { background: var(--glass-photo-off);');
    expect(block).toContain("@media (forced-colors: active)");
    expect(declared("--glass-nav")).toBe("rgba(24, 24, 24, 0.72)");
    expect(declared("--glass-nav-filter")).toBe("blur(28px) saturate(1.1)");
  });

  it("scroll-progress follows the page's scroll where the browser can, and is not there for reduced motion", () => {
    const block = (cssBlock(css, "@utility scroll-progress {") ?? "").replace(/\s+/g, " ");

    expect(block).toContain("display: none;");
    expect(block).toContain("@supports (animation-timeline: scroll())");
    expect(block).toContain("@media (prefers-reduced-motion: no-preference)");
    expect(block).toContain("animation-timeline: scroll(nearest);");
    expect(cssBlock(css, "@keyframes hale-progress {")).toContain("scaleX(1)");
  });

  it("drawer-line brings each line in 70 ms after the one before, and only fades for reduced motion", () => {
    const block = (cssBlock(css, "@utility drawer-line {") ?? "").replace(/\s+/g, " ");

    expect(block).toContain("animation-delay: calc(var(--line, 0) * 70ms);");
    expect(block).toContain("@media (prefers-reduced-motion: reduce)");
    expect(block).toContain("hale-fade 200ms linear both");
  });

  it("slot-dark is the ground behind the landing page's dark photographs", () => {
    expect(declared("--color-slot-dark")).toBe("#1A1713");
  });

  it("hero-scrim lays a foot, a wedge from the left and a flat layer over the hero, and band-scrim a wedge and a flat layer over the band", () => {
    const hero = (cssBlock(css, "@utility hero-scrim {") ?? "").replace(/\s+/g, " ");
    const band = (cssBlock(css, "@utility band-scrim {") ?? "").replace(/\s+/g, " ");

    expect(hero).toContain("linear-gradient(180deg, rgba(10, 9, 6, 0) 48%, rgba(10, 9, 6, 0.42) 100%)");
    expect(hero).toContain("linear-gradient(90deg, rgba(10, 9, 6, 0.30) 0%, rgba(10, 9, 6, 0) 58%)");
    expect(hero).toContain("linear-gradient(rgba(10, 9, 6, 0.50), rgba(10, 9, 6, 0.50))");
    expect(band).toContain("linear-gradient(90deg, rgba(10, 9, 6, 0.22) 0%, rgba(10, 9, 6, 0) 54%)");
    expect(band).toContain("linear-gradient(rgba(10, 9, 6, 0.62), rgba(10, 9, 6, 0.62))");
  });

  it.each(["scroll-wipe", "scroll-word", "scroll-parallax", "scroll-settle"])(
    "%s follows the scroll only where the browser can tie an animation to it, and is not there for reduced motion",
    (name) => {
      const block = (cssBlock(css, `@utility ${name} {`) ?? "").replace(/\s+/g, " ");

      expect(block, `no @utility ${name}`).not.toBe("");
      expect(block).toContain("@supports (animation-timeline: view())");
      expect(block).toContain("@media (prefers-reduced-motion: no-preference)");
      expect(block).toContain("animation-timeline: view();");
    },
  );

  it("scroll-wipe opens a photograph from the top over 900 ms, from a 1.06 zoom", () => {
    const block = (cssBlock(css, "@utility scroll-wipe {") ?? "").replace(/\s+/g, " ");
    const frames = (cssBlock(css, "@keyframes hale-wipe {") ?? "").replace(/\s+/g, " ");

    expect(block).toContain("animation: hale-wipe 900ms var(--ease-hale) both;");
    expect(frames).toContain("clip-path: inset(0 0 100% 0); transform: scale(1.06);");
    expect(frames).toContain("clip-path: inset(0 0 0 0); transform: scale(1);");
  });

  it("scroll-word lights a word from 30 to 100 percent", () => {
    const block = (cssBlock(css, "@utility scroll-word {") ?? "").replace(/\s+/g, " ");
    const frames = (cssBlock(css, "@keyframes hale-word {") ?? "").replace(/\s+/g, " ");

    expect(block).toContain("opacity: 0.3;");
    expect(frames).toContain("from { opacity: 0.3; }");
    expect(frames).toContain("to { opacity: 1; }");
  });

  it("scroll-parallax drifts a photograph 6 percent either way, and scroll-settle takes its section back to 0.94 and 0.55 as it leaves", () => {
    expect(cssBlock(css, "@keyframes hale-par {")).toMatch(/translateY\(-6%\)[\s\S]*translateY\(6%\)/);
    expect((cssBlock(css, "@keyframes hale-settle {") ?? "").replace(/\s+/g, " ")).toContain("transform: scale(0.94); opacity: 0.55;");
    expect(cssBlock(css, "@utility scroll-settle {")).toContain("animation-range: exit 0% exit 100%;");
  });

  it("back-top appears after 1500 px of scrolling and is simply there where the browser cannot tie it to the scroll", () => {
    const block = (cssBlock(css, "@utility back-top {") ?? "").replace(/\s+/g, " ");

    expect(block).toContain("@supports (animation-timeline: scroll())");
    expect(block).toContain("@media (prefers-reduced-motion: no-preference)");
    expect(block).toContain("animation-range: 1500px 1700px;");
    expect(block.indexOf("opacity: 0;")).toBeGreaterThan(block.indexOf("@media (prefers-reduced-motion: no-preference)"));
  });

  it("back-top is hidden, not only transparent, until it appears, so a link nobody can see cannot be pressed or tabbed to", () => {
    const block = (cssBlock(css, "@utility back-top {") ?? "").replace(/\s+/g, " ");
    const frames = (cssBlock(css, "@keyframes hale-back {") ?? "").replace(/\s+/g, " ");

    expect(block).toContain("animation: hale-back 320ms var(--ease-hale) both;");
    expect(block).toContain("visibility: hidden;");
    expect(frames).toContain("visibility: hidden;");
    expect(frames).toContain("visibility: visible;");
  });

  it("focus-ring draws the one focus ring", () => {
    expect(cssBlock(css, "@utility focus-ring {")).toContain("box-shadow: var(--focus);");
  });

  it.each(["photo", "app", "dialog", "badge", "lens"])("glass-%s has its fill, its filter and its fallbacks", (name) => {
    const block = cssBlock(css, `@utility glass-${name} {`) ?? "";

    expect(block, `no @utility glass-${name}`).not.toBe("");
    expect(block).toContain(`background: var(--glass-${name});`);
    expect(block).toContain(`backdrop-filter: var(--glass-${name}-filter);`);
    expect(block).toContain("@media (prefers-reduced-transparency: reduce)");
    expect(block).toContain("@media (forced-colors: active)");
    expect(block).toContain(":where(.noglass) &");
  });

  it.each(["photo", "app", "dialog", "badge"])("glass-%s swaps in its opaque fill without backdrop-filter", (name) => {
    const block = cssBlock(css, `@utility glass-${name} {`) ?? "";

    expect(block).toContain("@supports not (backdrop-filter: blur(1px))");
    expect(block).toContain(`var(--glass-${name}-off)`);
  });
});

describe("the fonts", () => {
  const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");

  it("loads Manrope and IBM Plex Mono, and nothing else", () => {
    expect(layout).toContain("Manrope");
    expect(layout).toContain("IBM_Plex_Mono");
    expect(layout).toContain('variable: "--font-manrope"');
    expect(layout).toContain('variable: "--font-plex-mono"');
    expect([...layout.matchAll(/(\w+)\(\{\s*variable/g)].map((match) => match[1])).toEqual(["Manrope", "IBM_Plex_Mono"]);
    for (const first of ["Cormorant_Garamond", "Jost", "Parisienne"]) expect(layout).not.toContain(first);
  });

  it("names them font-ui and font-ref", () => {
    expect(declared("--font-ui")).toMatch(/^var\(--font-manrope\)/);
    expect(declared("--font-ref")).toMatch(/^var\(--font-plex-mono\)/);
  });
});

// The tests above read globals.css as text. This one runs Tailwind's own compiler over it, so a typo, a bad nesting or a token in the
// wrong namespace shows up here and not when the first v2 screen is built: every v2 token and utility must turn into a class.
describe("Tailwind compiles the v2 tokens into classes", () => {
  const classes = [
    "bg-ink",
    "text-ink-2",
    "text-ink-3",
    "bg-paper",
    "bg-paper-2",
    "bg-paper-3",
    "border-line-1",
    "border-line-2",
    "bg-green-tint",
    "text-amber",
    "text-clay",
    "bg-menu",
    "bg-graphite",
    "rounded-pill",
    "rounded-glass",
    "rounded-card",
    "rounded-panel",
    "rounded-thumb",
    "rounded-hair",
    "shadow-elev-1",
    "shadow-elev-2",
    "shadow-elev-3",
    "shadow-focus",
    "aspect-photo",
    "font-ui",
    "font-ref",
    "ease-inout",
    "h-primary",
    "h-pill",
    "focus-ring",
    "press",
    "link-draw",
    "field-line",
    "animate-rise",
    "dialog-pop",
    "skeleton",
    "notice-line",
    "tick-draw",
    "ring-once",
    "skeleton-cream",
    "product-morph",
    "bg-cream",
    "glass-nav",
    "scroll-progress",
    "drawer-line",
    "hero-scrim",
    "band-scrim",
    "scroll-wipe",
    "scroll-word",
    "scroll-parallax",
    "scroll-settle",
    "back-top",
    "bg-slot-dark",
    "bg-paper-glint",
    "text-ink-disabled",
    "text-ink-faint",
    "photo-tone",
    "photo-owner",
    "t-display",
    "t-mono",
    "glass-photo",
    "glass-app",
    "glass-dialog",
    "glass-badge",
    "glass-lens",
  ];

  it("makes a class for each of them, and keeps the glass fallbacks", async () => {
    const { compile } = await import("@tailwindcss/node");
    const compiler = await compile(readFileSync(new URL("../app/globals.css", import.meta.url), "utf8"), {
      base: fileURLToPath(new URL("../..", import.meta.url)),
      onDependency: () => {},
    });
    const built = compiler.build(classes);

    // A utility that styles a child (tick-draw styles its path) comes out as ".tick-draw path {", so the test looks for the class
    // followed by a space or a brace, which also keeps ".bg-ink" from being found in ".bg-ink-2".
    for (const name of classes) expect(built, `no .${name} came out`).toMatch(new RegExp(`\\.${name}[ {]`));

    const glass = built.slice(built.indexOf(".glass-photo {"));
    expect(glass).toContain("@media (prefers-reduced-transparency: reduce)");
    expect(glass).toContain(":where(.noglass) &");
    expect(glass).toContain("@media (forced-colors: active)");
  });
});
