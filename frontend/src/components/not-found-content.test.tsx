import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { NotFoundContent } from "@/components/not-found-content";

// The 404 of the v2 design (Public-v2-Shopping, "404"): centred, quiet, and one click from everything.
describe("NotFoundContent", () => {
  const html = renderToStaticMarkup(<NotFoundContent />);

  it("says plainly that the page does not exist, and where everything is", () => {
    expect(html).toMatch(/<h1[^>]*>This page does not exist<\/h1>/);
    expect(html).toContain("The link may be old, or the page may have been taken down.");
    expect(html).toContain("Everything we sell and every treatment we offer is one click away.");
  });

  it("shows 404 as a small quiet label above the heading, not as a huge number", () => {
    expect(html).toMatch(/<div[^>]*text-ink-3[^>]*>404<\/div>/);
    expect(html).not.toMatch(/text-\[length:clamp\(64px/);
  });

  it("is centred in a column of 760 px", () => {
    expect(html).toContain("max-w-[760px]");
    expect(html).toContain("text-center");
  });

  it("offers the shop first, then Home, then Track an order", () => {
    const order = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);

    expect(order).toEqual(["/shop", "/", "/track"]);
    expect(html).toMatch(/<a[^>]*href="\/shop"[^>]*>Shop skincare/);
    expect(html).toMatch(/<a[^>]*href="\/"[^>]*>Home</);
    expect(html).toMatch(/<a[^>]*href="\/track"[^>]*>Track an order</);
  });

  it("uses the v2 pill for the main action and no first-round tokens", () => {
    expect(html).toContain("data-badge");
    expect(html).not.toMatch(/espresso|champagne|font-display|uppercase/);
  });
});
