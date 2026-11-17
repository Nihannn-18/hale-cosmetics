import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SiteFooter } from "@/components/site-footer";

describe("SiteFooter", () => {
  it("links to the owner's sign in from every public page, because no other page does", () => {
    const html = renderToStaticMarkup(<SiteFooter categories={[]} year={2026} />);

    expect(html).toMatch(/<a [^>]*href="\/admin\/login"[^>]*>Owner sign in</);
  });

  it("links to the track page under Clinic, as the design's footer does", () => {
    const html = renderToStaticMarkup(<SiteFooter categories={[]} year={2026} />);

    expect(html).toMatch(/<a [^>]*href="\/track"[^>]*>Track an order</);
  });

  it("still shows the phone number and the copyright line next to it", () => {
    const html = renderToStaticMarkup(<SiteFooter categories={[]} year={2026} />);

    expect(html).toContain("0777654756");
    expect(html).toContain("© 2026 HALE Cosmetics &amp; Aesthetics");
  });
});
