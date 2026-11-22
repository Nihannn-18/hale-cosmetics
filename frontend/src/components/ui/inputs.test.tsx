import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { Switch } from "@/components/ui/switch";

// The quantity stepper and the switch of the v2 design (DS-v2-Components.dc.html).
function stepper(props: Partial<Parameters<typeof QuantityStepper>[0]> = {}) {
  return renderToStaticMarkup(<QuantityStepper value={2} onChange={() => {}} label="Vitamin C Serum" {...props} />);
}

describe("QuantityStepper", () => {
  it("is a fully round box with a minus, the number and a plus, 48 px high", () => {
    const html = stepper({ value: 3 });

    expect(html).toMatch(/>−<[\s\S]*>3<[\s\S]*>\+</);
    expect(html).toContain("rounded-pill");
    expect(html).toContain("border-line-2");
    expect(html).toContain("h-12");
  });

  it("can be 56 px high on the product page", () => {
    expect(stepper({ size: "large" })).toContain("h-14");
  });

  it("can be 36 px high in a cart line", () => {
    const html = stepper({ size: "compact" });

    expect(html).toContain("h-9");
    expect(html).toContain("size-9");
    expect(html).toContain("min-w-6");
  });

  it("names its buttons after the product, so a screen reader knows which one it changes", () => {
    const html = stepper();

    expect(html).toContain('aria-label="Decrease quantity of Vitamin C Serum"');
    expect(html).toContain('aria-label="Increase quantity of Vitamin C Serum"');
  });

  it("announces a change of quantity politely, with figures that keep their width", () => {
    const html = stepper();

    expect(html).toMatch(/<span[^>]*aria-live="polite"[^>]*tabular-nums[^>]*>2</);
  });

  it("cannot go below the least or above the most", () => {
    const atLeast = stepper({ value: 1, min: 1 });
    const atMost = stepper({ value: 20, max: 20 });

    expect(atLeast).toMatch(/<button[^>]*aria-label="Decrease[^"]*"[^>]*disabled=""|<button[^>]*disabled=""[^>]*aria-label="Decrease/);
    expect(atLeast).not.toMatch(/<button[^>]*aria-label="Increase[^"]*"[^>]*disabled=""/);
    expect(atMost).toMatch(/<button[^>]*aria-label="Increase[^"]*"[^>]*disabled=""|<button[^>]*disabled=""[^>]*aria-label="Increase/);
  });

  it("lets a cart line go down to nothing, which removes it", () => {
    const html = stepper({ value: 1, min: 0 });

    expect(html).not.toMatch(/<button[^>]*aria-label="Decrease[^"]*"[^>]*disabled=""/);
  });

  it("has the one focus ring on each button", () => {
    expect(stepper().match(/focus-visible:focus-ring/g)).toHaveLength(2);
  });
});

describe("Switch", () => {
  it("is a switch a screen reader announces, named by its label", () => {
    const html = renderToStaticMarkup(<Switch label="Active" checked onChange={() => {}} />);

    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain(">Active<");
  });

  it("is 56 by 32 px, green when it is on and grey when it is off", () => {
    const on = renderToStaticMarkup(<Switch label="Active" checked onChange={() => {}} />);
    const off = renderToStaticMarkup(<Switch label="Active" checked={false} onChange={() => {}} />);

    expect(on).toContain("w-14");
    expect(on).toContain("h-8");
    expect(on).toContain("bg-green");
    expect(off).toContain("bg-line-2");
    expect(off).toContain('aria-checked="false"');
  });

  it("slides its knob 24 px when it is on", () => {
    expect(renderToStaticMarkup(<Switch label="Active" checked onChange={() => {}} />)).toContain("translate-x-6");
    expect(renderToStaticMarkup(<Switch label="Active" checked={false} onChange={() => {}} />)).not.toContain("translate-x-6");
  });

  it("is 44 px at the least to hit, and has the one focus ring", () => {
    const html = renderToStaticMarkup(<Switch label="Active" checked onChange={() => {}} />);

    expect(html).toContain("min-h-11");
    expect(html).toContain("focus-visible:focus-ring");
  });

  it("can be disabled while a change is being saved", () => {
    expect(renderToStaticMarkup(<Switch label="Active" checked onChange={() => {}} disabled />)).toContain("disabled");
  });
});

// A screen built to v2 uses only the v2 tokens (CLAUDE.md, "Frontend designs"). The first round's colours, fonts, corner sizes and
// capital letters are banned from the v2 controls, so one cannot creep back in while the two looks live side by side.
describe("the v2 controls", () => {
  const folder = fileURLToPath(new URL(".", import.meta.url));
  const files = readdirSync(folder).filter((name) => /\.tsx$/.test(name) && !name.endsWith(".test.tsx"));

  const FIRST_ROUND = [
    /espresso/,
    /ivory/,
    /champagne/,
    /sand-\d/,
    /blush/,
    /forest/,
    /clay-(500|700)/,
    /on-espresso/,
    /font-(display|script|sans|mono)\b/,
    /text-(display|h1|h2|lead|body|small|label|mono)\b/,
    /\buppercase\b/,
    /tracking-/,
    /rounded-(sm|md|lg|full)\b/,
    /duration-\(--motion/,
    /#[0-9A-Fa-f]{3,8}\b/,
  ];

  it("finds the controls", () => {
    expect(files.length).toBeGreaterThanOrEqual(9);
  });

  it.each(FIRST_ROUND.map((pattern) => [String(pattern), pattern] as const))("never use %s", (_name, pattern) => {
    const offenders = files.filter((name) => pattern.test(readFileSync(join(folder, name), "utf8")));

    expect(offenders).toEqual([]);
  });
});
