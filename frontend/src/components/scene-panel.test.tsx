import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ScenePanel } from "@/components/scene-panel";

// The panel beside the customer's log in and register forms. The landing page's hero used it until the redesign made the hero a photograph
// (step 7); the login pages lose it in step 12. It is drawn only in the browser: on the server it is the sand ground.
describe("ScenePanel", () => {
  it("is short on a phone and square-ish from 768 px, which suits a panel above or beside a form", () => {
    const html = renderToStaticMarkup(<ScenePanel />);

    expect(html).toMatch(/data-scene-panel[^>]*class="[^"]*h-\[220px\][^"]*md:aspect-\[1\/1\.06\]/);
  });

  it("keeps the caller's own classes", () => {
    expect(renderToStaticMarkup(<ScenePanel className="order-first" />)).toContain("order-first");
  });

  it("has its script line as real text", () => {
    const html = renderToStaticMarkup(<ScenePanel />);

    expect(html).toContain("Beauty inspired by real life");
    expect(html).toContain("font-script");
  });

  it("hides the picture from screen readers and draws no canvas on the server", () => {
    const html = renderToStaticMarkup(<ScenePanel />);

    expect(html).toMatch(/data-scene-stage[^>]*aria-hidden="true"/);
    expect(html).not.toContain("<canvas");
  });

  it("is not a hero any more: it takes no variant and leaves no second script line to avoid", () => {
    expect(ScenePanel.length).toBeLessThanOrEqual(1);
    expect(renderToStaticMarkup(<ScenePanel />).split("Beauty inspired by real life")).toHaveLength(2);
  });
});
