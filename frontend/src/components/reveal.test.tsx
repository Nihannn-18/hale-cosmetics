import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Reveal, RevealView } from "@/components/reveal";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

// The text between the braces that follow `header`, with nested braces matched.
function blockAfter(source: string, header: string): string {
  const start = source.indexOf(header);
  if (start < 0) return "";
  const open = source.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") depth -= 1;
    if (depth === 0) return source.slice(open + 1, i);
  }
  return "";
}

// The landing page's sections fade and rise 16 px into place the first time they scroll into view (Hale Landing.dc.html: 800 ms,
// data-reveal). The look is in globals.css and keyed on one attribute, so the component only has to say "pending" or "shown".
describe("RevealView", () => {
  it("says it is waiting, until it has been seen", () => {
    expect(renderToStaticMarkup(<RevealView shown={false}>words</RevealView>)).toContain('data-reveal="pending"');
  });

  it("says it has been seen", () => {
    expect(renderToStaticMarkup(<RevealView shown>words</RevealView>)).toContain('data-reveal="shown"');
  });

  it("is a div unless it is told what it is, and passes on the page's own attributes", () => {
    expect(renderToStaticMarkup(<RevealView shown={false}>words</RevealView>)).toMatch(/^<div /);

    const markup = renderToStaticMarkup(
      <RevealView shown={false} as="section" className="pb-4" aria-labelledby="heading">
        words
      </RevealView>,
    );

    expect(markup).toMatch(/^<section /);
    expect(markup).toContain('class="pb-4"');
    expect(markup).toContain('aria-labelledby="heading"');
    expect(markup).toContain(">words<");
  });
});

describe("Reveal", () => {
  it("starts out waiting, as the server draws it", () => {
    expect(renderToStaticMarkup(<Reveal as="section">words</Reveal>)).toContain('data-reveal="pending"');
  });
});

describe("the reveal rules in globals.css", () => {
  const hiding = blockAfter(css, "@media (scripting: enabled) and (prefers-reduced-motion: no-preference)");

  it("hides a section that is waiting, and moves it down 16 px, only where scripts run and motion is welcome", () => {
    const rule = blockAfter(hiding, '[data-reveal="pending"]');

    expect(rule).toMatch(/opacity:\s*0/);
    expect(rule).toMatch(/translate:\s*0 16px/);
  });

  it("hides nothing for someone without scripts or who has asked for reduced motion (the rule is only inside that media query)", () => {
    const outside = css.replace(`@media (scripting: enabled) and (prefers-reduced-motion: no-preference) {${hiding}}`, "");

    expect(hiding).not.toBe("");
    expect(outside).not.toMatch(/\[data-reveal="pending"\]\s*\{[^}]*opacity:\s*0/);
  });

  it("brings it in over 800 ms with the design's easing", () => {
    const rule = blockAfter(css, "[data-reveal] {");

    expect(rule).toContain("opacity var(--motion-reveal) var(--ease-hale)");
    expect(rule).toContain("translate var(--motion-reveal) var(--ease-hale)");
  });

  it("shows everything after five seconds if the page's scripts never started, so that content is never lost", () => {
    const rule = blockAfter(hiding, 'html:not([data-hydrated]) [data-reveal="pending"]');

    expect(rule).toMatch(/animation:\s*hale-reveal-failsafe 0\.01s 5s forwards/);
    const frames = blockAfter(css, "@keyframes hale-reveal-failsafe");
    expect(frames).toMatch(/opacity:\s*1/);
    expect(frames).toMatch(/translate:\s*0 0/);
  });
});
