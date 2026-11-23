import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

// The first round's look (warm ivory and sand, espresso brown, champagne gold, Cormorant, Jost and Parisienne, tracked capitals) was replaced
// by the v2 look (docs/redesign/build-plan.md) and removed in its last step. This test fails if any of it comes back: in globals.css, in the
// layout's fonts, in a class name, or as an import of one of the first-round components that were deleted. It reads the code with its
// comments taken out, because a comment may say what the first round was.
const src = fileURLToPath(new URL("..", import.meta.url));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

function withoutComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\*)/.test(line))
    .map((line) => line.replace(/\s\/\/\s.*$/, ""))
    .join("\n");
}

const files = sourceFiles(src);
const code = (file: string) => withoutComments(readFileSync(file, "utf8"));
const offenders = (pattern: RegExp, only: (file: string) => boolean = () => true) =>
  files.filter(only).filter((file) => pattern.test(code(file))).map((file) => relative(src, file));

describe("the first round's tokens", () => {
  const css = withoutComments(readFileSync(join(src, "app", "globals.css"), "utf8"));

  it("finds the source files", () => {
    expect(files.length).toBeGreaterThan(100);
    expect(css).toContain("--color-ink:");
  });

  it("are not defined in globals.css: no ivory, sand, blush, champagne, espresso or forest, the old clay shades or the warm line", () => {
    expect(css).not.toMatch(/--color-(ivory|sand|blush|champagne|on-espresso|espresso|forest|hairline|white)\b/);
    expect(css).not.toMatch(/--color-clay-(500|700)\b/);
    expect(css).not.toMatch(/--color-line:/);
  });

  it("are not defined in globals.css: no serif or script font, no first-round type scale, radii or shadow", () => {
    expect(css).not.toMatch(/--font-(display|script|jost|cormorant|parisienne|mono)\b/);
    expect(css).not.toMatch(/--text-(display|h1|h2|lead|body|small|label|mono)\b/);
    expect(css).not.toMatch(/--radius-(sm|md|lg|full)\b/);
    expect(css).not.toMatch(/--shadow-overlay\b/);
  });

  it("are not used by the base layer or by a helper class that was left behind", () => {
    expect(css).not.toMatch(/\.(shimmer|sand-panel|drift)\b/);
    expect(css).not.toContain("hale-drift");
    expect(css).not.toMatch(/var\(--color-(ivory|sand|champagne|espresso|forest)/);
  });
});

describe("the first round's fonts", () => {
  it("are not loaded or named anywhere in the code", () => {
    expect(offenders(/Cormorant|Jost\b|Parisienne|--font-(cormorant|jost|parisienne)/)).toEqual([]);
  });

  it("are not used as classes: no font-display, font-script or font-mono", () => {
    expect(offenders(/\bfont-(display|script|mono)\b/)).toEqual([]);
  });
});

describe("the first round's classes", () => {
  it("are not written in any component or page: no espresso, ivory, sand, champagne, forest, blush or old clay colour", () => {
    expect(
      offenders(/\b(?:[a-z-]+:)*(?:bg|text|border|ring|from|to|via|fill|stroke|outline|divide|shadow|decoration|accent|caret|placeholder)-(?:espresso|ivory|sand|champagne|forest|on-espresso|blush|hairline)\b/),
    ).toEqual([]);
    expect(offenders(/\b(?:bg|text|border|ring|fill|stroke|outline|divide)-clay-(?:500|700)\b/)).toEqual([]);
  });

  it("are not written in any component or page: no tracked capitals (uppercase, or wide letter spacing), and no first-round type or radius classes", () => {
    // A reference number is spaced 0.02em and a 404 0.08em; the first round's capitals were spaced 0.1em to 0.18em.
    expect(offenders(/\buppercase\b|\btext-label\b|tracking-\[0\.(?:1\d*|[2-9]\d*)em\]/)).toEqual([]);
    expect(offenders(/\brounded-(?:sm|md|lg|full)\b/)).toEqual([]);
    expect(offenders(/\btext-(?:display|h1|h2|lead|small|mono|body)\b/)).toEqual([]);
  });

  it("are not reached through the motion names the first round made up: --motion-base, --motion-stagger", () => {
    expect(offenders(/--motion-(base|stagger)\b/)).toEqual([]);
  });
});

describe("the first round's components", () => {
  const removed = ["button-styles", "text-field", "form-controls", "load-error", "retry-button", "quantity-stepper", "product-plate", "action-dialog", "confirm-dialog", "switch-button", "eligibility-chip", "invoice-status-badge", "status-badge", "search-form", "low-stock-box", "purchase-report"];

  it.each(removed)("%s is gone from components/", (name) => {
    expect(existsSync(join(src, "components", `${name}.tsx`)) || existsSync(join(src, "components", `${name}.ts`))).toBe(false);
  });

  it("are not imported from anywhere", () => {
    const pattern = new RegExp(`from "@/components/(${removed.join("|")})"`);

    expect(offenders(pattern)).toEqual([]);
  });
});
