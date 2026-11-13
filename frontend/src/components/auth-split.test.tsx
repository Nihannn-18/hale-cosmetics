import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AuthSplit } from "@/components/auth-split";
import { ScenePanel } from "@/components/scene-panel";

// Log in and Create an account are not in the approved designs. They reuse the Landing hero's idea: the words
// on one side and a calm panel with the 3D bottle on the other.
describe("AuthSplit", () => {
  const html = renderToStaticMarkup(
    <AuthSplit title="Create an account" intro="With an account you can see your orders.">
      <form>THE FORM</form>
    </AuthSplit>,
  );

  it("shows the title as the page's one heading, then the intro and the form", () => {
    expect(html).toContain(">Create an account</h1>");
    expect(html).toContain("With an account you can see your orders.");
    expect(html).toContain("THE FORM");
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("leaves the intro out when there is none", () => {
    const plain = renderToStaticMarkup(
      <AuthSplit title="Log in">
        <form>THE FORM</form>
      </AuthSplit>,
    );

    // The script line on the panel is the only paragraph left; with an intro there are two.
    expect(plain).toContain(">Log in</h1>");
    expect(plain.match(/<p/g)).toHaveLength(1);
    expect(html.match(/<p/g)).toHaveLength(2);
  });

  it("puts the form before the panel in the page, so a screen reader and the Tab key reach the form first", () => {
    expect(html.indexOf("THE FORM")).toBeGreaterThan(-1);
    expect(html.indexOf("THE FORM")).toBeLessThan(html.indexOf("data-scene-panel"));
  });

  it("moves the panel above the form on a narrow screen and beside it from 768 px", () => {
    expect(html).toMatch(/data-scene-panel[^>]*class="[^"]*order-first[^"]*md:order-last/);
    expect(html).toContain("md:grid-cols-2");
  });

  it("draws no 3D on the server: the canvas arrives only in the browser", () => {
    expect(html).not.toContain("<canvas");
  });
});

describe("ScenePanel", () => {
  const html = renderToStaticMarkup(<ScenePanel />);

  it("is a sand-coloured ground until the browser decides how to draw the scene", () => {
    expect(html).toContain("data-scene-panel");
    expect(html).toContain("bg-sand-200");
    expect(html).not.toContain("<canvas");
  });

  it("hides the picture from screen readers, because it carries no information", () => {
    expect(html).toMatch(/data-scene-stage[^>]*aria-hidden="true"/);
  });

  it("carries the design's one script line for the page, as real text", () => {
    expect(html).toContain("Beauty inspired by real life");
    expect(html).toContain("font-script");
  });
});
