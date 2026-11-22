import { Suspense, type ReactElement } from "react";
import { describe, expect, it } from "vitest";

import LandingLayout from "@/app/(landing)/layout";
import { CartDrawer } from "@/components/cart-drawer";
import { CartToast } from "@/components/cart-toast";
import { SiteChrome } from "@/components/site-chrome";
import { SiteHeader } from "@/components/site-header";
import { findAll } from "@/lib/test-tree";

function mainOf(chrome: ReactElement) {
  const [main] = findAll(chrome, (element) => element.type === "main");
  return main;
}

// The frame of every public page: header, page, footer. The usual page sits in a padded column; the landing page has none,
// because its sections run the full width and set their own padding (its dark WhatsApp band touches both edges).
describe("SiteChrome", () => {
  const child = <p>page</p>;

  it("puts an ordinary page in a padded, centred column of the design's width", () => {
    const main = mainOf(SiteChrome({ children: child }));

    expect(String(main.props.className)).toContain("px-[clamp(18px,4vw,56px)]");
    expect(findAll(main, (element) => String(element.props.className ?? "").includes("max-w-content"))).toHaveLength(1);
  });

  it("is the page container the v2 layouts are measured against, so a table or the footer reflows by the page's width", () => {
    const [root] = findAll(SiteChrome({ children: child }), (element) => String(element.props.className ?? "").includes("@container/page"));

    expect(root).toBeDefined();
    expect(String(root.props.className)).toContain("flex-1");
  });

  it("keeps an ordinary page clear of the floating navigation pill above it", () => {
    const main = mainOf(SiteChrome({ children: child }));

    expect(String(main.props.className)).toContain("pt-[clamp(112px,12vw,150px)]");
    // The boards' pages are white with ink text; the first round's ivory is only what the body falls back to.
    expect(String(main.props.className)).toContain("bg-paper");
    expect(String(main.props.className)).toContain("text-ink");
  });

  it("tells the pill when there is a photograph behind it, and never otherwise", () => {
    const header = (overPhoto?: boolean) => findAll(SiteChrome({ children: child, overPhoto }), (element) => element.type === SiteHeader)[0];

    expect(header(true).props.overPhoto).toBe(true);
    expect(header(false).props.overPhoto).toBe(false);
    expect(header().props.overPhoto).toBe(false);
  });

  it("gives a bare page the whole width: no padding and no column around it", () => {
    const main = mainOf(SiteChrome({ children: child, bare: true }));

    expect(String(main.props.className)).not.toContain("px-");
    expect(String(main.props.className)).not.toContain("pt-");
    expect(findAll(main, (element) => String(element.props.className ?? "").includes("max-w-content"))).toHaveLength(0);
  });

  it("has the cart drawer and the Added to cart notice, once each, on an ordinary page and on a bare one", () => {
    for (const bare of [false, true]) {
      const chrome = SiteChrome({ children: child, bare });

      expect(findAll(chrome, (element) => element.type === CartDrawer), `bare ${bare}`).toHaveLength(1);
      expect(findAll(chrome, (element) => element.type === CartToast), `bare ${bare}`).toHaveLength(1);
    }
  });

  it("still has the header and the footer around a bare page", () => {
    const chrome = SiteChrome({ children: child, bare: true });

    expect(findAll(chrome, (element) => element.type === SiteHeader)).toHaveLength(1);
    expect(findAll(chrome, (element) => element.type === Suspense)).toHaveLength(1);
  });
});

describe("the landing layout", () => {
  it("is the site's frame in its bare form", () => {
    const layout = LandingLayout({ children: <p>page</p>, params: Promise.resolve({}) }) as ReactElement<{ bare?: boolean }>;

    expect(layout.type).toBe(SiteChrome);
    expect(layout.props.bare).toBe(true);
  });
});
