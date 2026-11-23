import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { StockWorkspaceView } from "@/components/stock-workspace";

describe("StockWorkspaceView", () => {
  it("shows what was done as the dashboard's notice, glass at the top centre, with a status line for a screen reader", () => {
    const html = renderToStaticMarkup(<StockWorkspaceView notice={{ message: "Purchase recorded", visible: true }}>the page</StockWorkspaceView>);

    expect(html).toMatch(/role="status"[^>]*>Purchase recorded</);
    expect(html).toContain("glass-app");
    expect(html).toContain("left-1/2");
    expect(html.indexOf("Purchase recorded")).toBeLessThan(html.indexOf("the page"));
  });

  it("says nothing aloud when nothing was done, and still shows the page", () => {
    const html = renderToStaticMarkup(<StockWorkspaceView notice={{ message: "", visible: false }}>the page</StockWorkspaceView>);

    expect(html).not.toMatch(/role="status"[^>]*>[^<]/);
    expect(html).toContain("the page");
  });
});
