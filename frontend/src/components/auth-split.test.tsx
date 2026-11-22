import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AuthSplit } from "@/components/auth-split";

// Log in and Create an account (Public-v2-SignIn): the form on the left on white, a photograph on the right with a line of words in dark
// glass at its foot, and below 900 px of the page a short banner above the form instead. The 3D bottle of the first round is gone.
describe("AuthSplit", () => {
  const html = renderToStaticMarkup(
    <AuthSplit title="Create an account" sub="It takes a minute." caption="Your orders and requests, in one place.">
      <form>THE FORM</form>
    </AuthSplit>,
  );

  it("shows the title as the page's one heading, then the sub line and the form", () => {
    expect(html).toContain(">Create an account</h1>");
    expect(html).toContain("It takes a minute.");
    expect(html).toContain("THE FORM");
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.indexOf("</h1>")).toBeLessThan(html.indexOf("It takes a minute."));
    expect(html.indexOf("It takes a minute.")).toBeLessThan(html.indexOf("THE FORM"));
  });

  it("leaves the sub line out when there is none", () => {
    const plain = renderToStaticMarkup(
      <AuthSplit title="Log in" caption="Words">
        <form>THE FORM</form>
      </AuthSplit>,
    );

    // The caption is drawn twice (on the banner and on the photograph, one of them hidden), so two paragraphs; the sub line makes a third.
    expect(plain.match(/<p/g)).toHaveLength(2);
    expect(html.match(/<p/g)).toHaveLength(3);
  });

  it("says its words in dark glass over the photograph, as real text, on the banner and on the wide photograph", () => {
    expect(html.match(/Your orders and requests, in one place\./g)).toHaveLength(2);
    expect(html.match(/glass-photo/g)).toHaveLength(2);
  });

  it("shows the banner only below 900 px of the page and the wide photograph only above it", () => {
    expect(html).toContain("@min-[900px]/page:hidden");
    expect(html).toContain("@max-[900px]/page:hidden");
    expect(html).toContain("@max-[900px]/page:grid-cols-1");
    expect(html).toContain("grid-cols-2");
  });

  it("puts the form before the wide photograph in the page, so a screen reader and the Tab key reach it first", () => {
    expect(html.indexOf("THE FORM")).toBeLessThan(html.lastIndexOf("Your orders and requests, in one place."));
  });

  it("shows the owner's logo above the title, linked home, and takes the photographs as decoration", () => {
    expect(html).toContain('href="/"');
    expect(html).toContain('alt="Hale Cosmetics"');
    expect(html.indexOf('alt="Hale Cosmetics"')).toBeLessThan(html.indexOf("<h1"));
    expect(html.match(/alt=""/g)).toHaveLength(2);
  });

  it("makes the logo link 44 px high on a touch screen, where the 26 px picture alone would be too small to press", () => {
    expect(html).toMatch(/<a[^>]*class="[^"]*pointer-coarse:min-h-11[^"]*"[^>]*href="\/"/);
  });

  it("draws no 3D scene and keeps nothing of the first round: no canvas, no sand panel, no script face", () => {
    expect(html).not.toContain("<canvas");
    expect(html).not.toContain("data-scene");
    expect(html).not.toContain("sand-");
    expect(html).not.toContain("font-script");
  });
});
