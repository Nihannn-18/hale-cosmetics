import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AuthSplit } from "@/components/auth-split";
import { SLOGAN } from "@/lib/auth-showcase";

// Log in and Create an account: the form on the left on white, and on the right (the banner above the form on a phone) the showcase, the
// shop's photographs in a slow slideshow with the shop's line and three glass cards (components/auth-showcase.tsx). The form's own words
// come in one after another. The 3D bottle of the first round is gone.
describe("AuthSplit", () => {
  const html = renderToStaticMarkup(
    <AuthSplit title="Create an account" sub="It takes a minute." note="A short note under the form." first={1}>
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

  it("leaves the sub line and the note out when there are none", () => {
    const plain = renderToStaticMarkup(
      <AuthSplit title="Log in">
        <form>THE FORM</form>
      </AuthSplit>,
    );

    expect(plain).not.toContain("t-body text-ink-3");
    expect(plain).not.toContain("A short note");
    expect(html).toContain("A short note under the form.");
  });

  it("puts the note after the form, quietly", () => {
    expect(html.indexOf("THE FORM")).toBeLessThan(html.indexOf("A short note under the form."));
    expect(html).toMatch(/<p[^>]*class="[^"]*t-small text-ink-3[^"]*"[^>]*>A short note under the form\./);
  });

  it("draws the showcase once, with the shop's line, the three cards and the dots", () => {
    expect(html.match(new RegExp(SLOGAN, "g"))).toHaveLength(1);
    expect(html).toContain("Track your orders");
    expect(html).toContain('aria-label="Choose a photograph"');
  });

  it("opens the showcase on the photograph the page chose", () => {
    expect(html).toContain("intro-mask");
    expect(html).not.toContain("hero-leaf-shadow");
  });

  it("puts the form before the showcase in the page, so a screen reader and the Tab key reach it first, and brings the showcase above it on a phone", () => {
    expect(html.indexOf("THE FORM")).toBeLessThan(html.indexOf(SLOGAN));
    expect(html).toContain("@max-[900px]/page:order-first");
  });

  it("fills the screen, so the photograph reaches the foot of a tall window, and is never shorter than 760 px", () => {
    expect(html).toContain("min-h-[max(760px,100dvh)]");
  });

  it("is two columns above 900 px of the page and one below, with no banner hidden inside the form's column any more", () => {
    expect(html).toContain("grid-cols-2");
    expect(html).toContain("@max-[900px]/page:grid-cols-1");
    expect(html).not.toContain("-mx-6");
  });

  it("is on white with the dark logo by default, as the customer's pages are, and has no way back link unless it is given one", () => {
    expect(html).toContain("bg-paper");
    expect(html).not.toContain("bg-menu");
    expect(html).toContain("%2Flogo.png");
    expect(html).not.toContain("logo-white.png");
    expect(html).not.toContain("Back to the shop");
  });

  const dark = renderToStaticMarkup(
    <AuthSplit tone="dark" kind="owner" title="Owner sign in" sub="A sub line." note="A short note." backLink={{ href: "/", label: "Back to the shop" }}>
      <form>THE FORM</form>
    </AuthSplit>,
  );

  it("puts the form on the dashboard's dark in the dark tone, with the white logo and words in white", () => {
    expect(dark).toContain("bg-menu text-paper");
    expect(dark).toContain("logo-white.png");
    expect(dark).toContain("text-paper/76");
    expect(dark).toContain("text-paper/74");
    expect(dark).not.toContain("text-ink-3");
  });

  it("draws the owner's showcase when it is told it is the owner's, and the customer's otherwise", () => {
    expect(dark).toContain("What the dashboard is for");
    expect(dark).not.toContain("Track your orders");
    expect(html).toContain("What an account gives you");
  });

  it("gives the way back to the shop as the last thing under the form, after the note, a little after it", () => {
    expect(dark.indexOf("A short note.")).toBeLessThan(dark.indexOf("Back to the shop"));
    expect(dark).toMatch(/--delay:380ms[^>]*class="enter-in mt-3"/);
    expect(dark).toMatch(/<a[^>]*>Back to the shop<\/a>/);
  });

  it("brings the form's words in one after another, each a little later than the one before", () => {
    const values = [...html.matchAll(/--delay:(\d+)ms[^>]*class="enter-in(?! glass)[^"]*(?:mt-|flex)/g)].map((match) => Number(match[1]));

    expect(values.length).toBeGreaterThanOrEqual(4);
    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(values[0]).toBe(0);
  });

  it("shows the owner's logo above the title, linked home, and the photographs are decoration", () => {
    expect(html).toContain('href="/"');
    expect(html).toContain('alt="Hale Cosmetics"');
    expect(html.indexOf('alt="Hale Cosmetics"')).toBeLessThan(html.indexOf("<h1"));
    expect(html).toContain('alt=""');
    expect(html).not.toContain("Clay mask");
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
