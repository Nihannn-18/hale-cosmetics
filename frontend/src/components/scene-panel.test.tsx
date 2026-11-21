import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ScenePanel } from "@/components/scene-panel";

// The panel beside the sign in forms (the default) and the landing page's hero (the "hero" look). Both are drawn only in the
// browser; on the server each is the sand ground.
describe("ScenePanel looks", () => {
  it("is short on a phone and square-ish from 768 px beside the forms, by default", () => {
    const html = renderToStaticMarkup(<ScenePanel />);

    expect(html).toMatch(/data-scene-panel[^>]*class="[^"]*h-\[220px\][^"]*md:aspect-\[1\/1\.06\]/);
  });

  it("is square-ish at every width in the landing hero, as the design draws it", () => {
    const html = renderToStaticMarkup(<ScenePanel variant="hero" />);

    expect(html).toMatch(/data-scene-panel[^>]*class="[^"]*aspect-\[1\/1\.06\]/);
    expect(html).not.toContain("h-[220px]");
    expect(html).not.toContain("md:aspect-[1/1.06]");
  });

  it("keeps the caller's own classes in both looks", () => {
    expect(renderToStaticMarkup(<ScenePanel className="order-first" />)).toContain("order-first");
    expect(renderToStaticMarkup(<ScenePanel variant="hero" className="order-first" />)).toContain("order-first");
  });
});

describe("ScenePanel script line", () => {
  it("is drawn by default, as real text", () => {
    const html = renderToStaticMarkup(<ScenePanel />);

    expect(html).toContain("Beauty inspired by real life");
    expect(html).toContain("font-script");
  });

  it("is left out when the page already has its script line (the design's one per page)", () => {
    const html = renderToStaticMarkup(<ScenePanel variant="hero" script={false} />);

    expect(html).not.toContain("Beauty inspired by real life");
    expect(html).not.toContain("font-script");
  });

  it("still hides the picture from screen readers when the script line is left out", () => {
    const html = renderToStaticMarkup(<ScenePanel variant="hero" script={false} />);

    expect(html).toMatch(/data-scene-stage[^>]*aria-hidden="true"/);
  });
});
