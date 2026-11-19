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
