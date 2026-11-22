import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SiteHeaderView } from "@/components/site-header";
import { findAll } from "@/lib/test-tree";

// The navigation pill and the phone menu of the v2 design (Public-v2-Landing-1440 and -390): a floating dark glass pill with the white
// logo, the links, the account and the cart, 72 px high on a desktop and 60 px on a phone, condensing as the page scrolls, hiding when
// the person scrolls down and returning when they scroll up, with a progress line along its bottom edge.
type Props = Parameters<typeof SiteHeaderView>[0];

function props(overrides: Partial<Props> = {}): Props {
  return {
    pathname: "/",
    scrolled: false,
    hidden: false,
    menuOpen: false,
    menuRef: createRef<HTMLDialogElement>(),
    cart: <a href="/cart">cart slot</a>,
    onOpenMenu: () => {},
    onCloseMenu: () => {},
    ...overrides,
  };
}

const view = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<SiteHeaderView {...props(overrides)} />);

describe("the pill", () => {
  it("floats at the top of the page without taking any room, and is dark glass with a round edge", () => {
    const html = view();

    expect(html).toMatch(/^<header[^>]*sticky[^>]*h-0/);
    expect(html).toContain("glass-nav");
    expect(html).toContain("rounded-pill");
    expect(html).toContain("overflow-hidden");
  });

  it("is 72 px high on a desktop and 60 px on a phone, 22 px from the top on a desktop and 16 on a phone", () => {
    const html = view();

    expect(html).toContain("h-[60px]");
    expect(html).toContain("min-[900px]:h-[72px]");
    expect(html).toContain("top-4");
    expect(html).toContain("min-[900px]:top-[22px]");
  });

  it("condenses once the page has scrolled: 60 px high on a desktop too", () => {
    const calm = view();
    const scrolled = view({ scrolled: true });

    expect(calm).toContain('data-scrolled="false"');
    expect(scrolled).toContain('data-scrolled="true"');
    expect(scrolled).toContain("min-[900px]:h-[60px]");
    expect(calm).not.toContain("min-[900px]:h-[60px]");
  });

  it("is the hero's lighter glass only over a photograph, and the denser glass over any other page", () => {
    expect(view()).toContain('data-photo="false"');
    expect(view({ overPhoto: true })).toContain('data-photo="true"');
  });

  it("slides up out of sight when it is hidden, and sits in place when it is not", () => {
    expect(view({ hidden: true })).toContain("-translate-y-[140px]");
    expect(view()).toContain("translate-y-0");
    expect(view({ hidden: true })).toContain("duration-(--t-move)");
  });

  it("carries a progress line along its bottom edge that follows the page's scroll", () => {
    expect(view()).toMatch(/<span[^>]*aria-hidden="true"[^>]*scroll-progress/);
  });

  it("has the white logo, named for the page it goes to", () => {
    const html = view();

    expect(html).toMatch(/<a[^>]*aria-label="Hale Cosmetics, home"[^>]*href="\/"|<a[^>]*href="\/"[^>]*aria-label="Hale Cosmetics, home"/);
    expect(html).toContain("logo-white.png");
  });
});

describe("the links", () => {
  it("are Home, Shop, Treatments, Consultation and Track order, in the design's order, in a navigation called Main", () => {
    const html = view();
    const nav = /<nav aria-label="Main"[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1] ?? "";

    expect([...nav.matchAll(/>([A-Z][A-Za-z ]+)<(?:\/a|span)/g)].map((match) => match[1])).toEqual([
      "Home",
      "Shop",
      "Treatments",
      "Consultation",
      "Track order",
    ]);
  });

  it("are 18 px at weight 500 in white, and only from 900 px up", () => {
    const html = view();

    expect(html).toContain("text-[18px] font-medium");
    expect(html).toMatch(/<nav aria-label="Main"[^>]*hidden[^>]*min-\[900px\]:flex/);
  });

  it("underlines the page the person is on, and marks it for a screen reader", () => {
    const html = view({ pathname: "/shop/4" });

    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*>Shop<span/);
    // One page is marked in the pill, and the same one in the phone menu.
    expect(html.slice(0, html.indexOf("<dialog")).match(/aria-current="page"/g)).toHaveLength(1);
    expect(html.slice(html.indexOf("<dialog")).match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain("text-paper");
  });

  it("underlines Home only on the landing page", () => {
    expect(view({ pathname: "/" })).toMatch(/aria-current="page"[^>]*>Home</);
    expect(view({ pathname: "/shop" })).not.toMatch(/aria-current="page"[^>]*>Home</);
  });

  it("draw their underline on hover and are 44 px high on a touch screen", () => {
    const html = view({ pathname: "/shop" });

    expect(html).toContain("link-draw");
    expect(html).toContain("pointer-coarse:min-h-11");
    expect(html).toContain("text-paper/82");
  });
});

describe("the account, the cart and the menu button", () => {
  it("has the account icon on a desktop, 44 px round, and not on a phone", () => {
    const html = view();

    expect(html).toMatch(/<a[^>]*aria-label="Your account"[^>]*>/);
    expect(html).toContain("hidden min-[900px]:inline-flex");
    expect(html).toContain("size-11");
  });

  it("has the cart where it is told to", () => {
    expect(view()).toContain("cart slot");
  });

  it("has a menu button on a phone only, that opens a dialog", () => {
    const html = view();

    expect(html).toMatch(/<button[^>]*aria-label="Open the menu"[^>]*>/);
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("min-[900px]:hidden");
    expect(view({ menuOpen: true })).toContain('aria-expanded="true"');
  });

  it("opens the menu from the button and closes it from the sheet", () => {
    const opened: string[] = [];
    const tree = SiteHeaderView(props({ onOpenMenu: () => opened.push("open"), onCloseMenu: () => opened.push("close") }));
    const open = findAll(tree, (element) => element.props["aria-label"] === "Open the menu")[0];
    const close = findAll(tree, (element) => element.props["aria-label"] === "Close the menu")[0];

    (open.props.onClick as () => void)();
    (close.props.onClick as () => void)();
    expect(opened).toEqual(["open", "close"]);
  });
});

describe("the phone menu", () => {
  it("is a full-height dialog of dark glass over the page, named Menu", () => {
    const html = view();

    expect(html).toMatch(/<dialog[^>]*aria-label="Menu"/);
    expect(html).toMatch(/<dialog[^>]*glass-photo/);
    expect(html).toMatch(/<dialog[^>]*h-dvh/);
  });

  it("lists the same links in the display size, each ruled beneath, and staggers them in 70 ms apart", () => {
    const html = view();
    const dialog = /<dialog[\s\S]*<\/dialog>/.exec(html)?.[0] ?? "";

    expect(dialog.match(/t-h1/g)!.length).toBeGreaterThanOrEqual(5);
    expect(dialog).toContain("border-b border-paper/16");
    expect(dialog).toContain("transition-delay:60ms");
    expect(dialog).toContain("transition-delay:130ms");
  });

  it("has a close button of 44 px, the phone number and the owner's sign in", () => {
    const html = view();
    const dialog = /<dialog[\s\S]*<\/dialog>/.exec(html)?.[0] ?? "";

    expect(dialog).toMatch(/<button[^>]*aria-label="Close the menu"/);
    expect(dialog).toContain("size-11");
    expect(dialog).toContain("0777654756");
    expect(dialog).toMatch(/<a[^>]*href="\/admin\/login"[^>]*>Owner sign in</);
  });
});
