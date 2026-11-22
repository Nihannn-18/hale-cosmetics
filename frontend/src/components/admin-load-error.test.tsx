import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminLoadError } from "@/components/admin-load-error";
import DashboardNotFound from "@/app/admin/(app)/not-found";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: () => {}, refresh: () => {} }),
}));

// The dashboard's two whole-page states (Admin-v2-Core): "We could not load this" and the dashboard 404.
describe("AdminLoadError", () => {
  const html = renderToStaticMarkup(<AdminLoadError />);

  it("is an alert in a card, with a clay icon, the board's words, and Try again", () => {
    expect(html).toContain('role="alert"');
    expect(html).toContain("size-[54px]");
    expect(html).toContain("bg-clay-tint text-clay");
    expect(html).toContain(">We could not load this<");
    expect(html).toContain("Nothing has been changed or lost. The page could not read its data, which is our end, not yours.");
    expect(html).toContain(">Try again<");
  });

  it("takes its own title and words, and its own button", () => {
    const custom = renderToStaticMarkup(
      <AdminLoadError title="We could not load the orders" retry={<a href="/x">Again</a>}>
        Check it.
      </AdminLoadError>,
    );

    expect(custom).toContain(">We could not load the orders<");
    expect(custom).toContain("Check it.");
    expect(custom).toContain(">Again<");
    expect(custom).not.toContain(">Try again<");
  });
});

describe("the dashboard's 404", () => {
  const html = renderToStaticMarkup(<DashboardNotFound />);

  it("says 404 in the mono face, the board's title and words, and goes back to the Overview", () => {
    expect(html).toMatch(/font-ref[^"]*">404</);
    expect(html).toMatch(/<h2[^>]*>That page is not in the dashboard<\/h2>/);
    expect(html).toContain("The link may be from an older version of the dashboard, or the record may have been deleted.");
    expect(html).toMatch(/<a [^>]*href="\/admin"[^>]*>Back to Overview<\/a>/);
  });

  it("has no h1 of its own (the top bar's title is the page's one)", () => {
    expect(html).not.toContain("<h1");
  });
});
