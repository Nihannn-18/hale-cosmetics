import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AnimatedPrice } from "@/components/animated-price";

// A price on the landing page counts up when it scrolls into view, but what the server sends, and what anyone without scripts or with
// reduced motion sees, is the API's price as the shop writes it (rule R7). The counting itself is in lib/count-up.ts.
describe("AnimatedPrice", () => {
  it("is the API's price, as the shop writes it, and never a made up number", () => {
    expect(renderToStaticMarkup(<AnimatedPrice price="2000.00" />)).toBe("<div>Rs. 2,000</div>");
    expect(renderToStaticMarkup(<AnimatedPrice price="1750.50" />)).toBe("<div>Rs. 1,750.50</div>");
  });

  it("keeps the page's own classes", () => {
    expect(renderToStaticMarkup(<AnimatedPrice price="2000.00" className="whitespace-nowrap text-[15px]" />)).toBe(
      '<div class="whitespace-nowrap text-[15px]">Rs. 2,000</div>',
    );
  });

  it("is plain text, not hidden and not a live region, so a screen reader reads what is there when it gets to it", () => {
    const markup = renderToStaticMarkup(<AnimatedPrice price="2000.00" />);

    expect(markup).not.toContain("aria-");
  });
});
