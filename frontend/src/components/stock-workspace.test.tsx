import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { StockWorkspaceView } from "@/components/stock-workspace";

describe("StockWorkspaceView", () => {
  it("shows what was done above the page, as a status the way the other saved notices are", () => {
    const html = renderToStaticMarkup(<StockWorkspaceView message="Purchase recorded">the page</StockWorkspaceView>);

    expect(html).toMatch(/role="status"[^>]*>Purchase recorded</);
    expect(html.indexOf("Purchase recorded")).toBeLessThan(html.indexOf("the page"));
  });

  it("shows no notice when nothing was done", () => {
    const html = renderToStaticMarkup(<StockWorkspaceView message={null}>the page</StockWorkspaceView>);

    expect(html).not.toContain('role="status"');
    expect(html).toContain("the page");
  });
});
