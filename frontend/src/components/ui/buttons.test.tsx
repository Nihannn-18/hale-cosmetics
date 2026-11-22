import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PillButton } from "@/components/ui/pill-button";
import { RoundArrowButton } from "@/components/ui/round-arrow-button";
import { TextLink } from "@/components/ui/text-link";

// The buttons and links of the v2 design (DS-v2-Components.dc.html, "Buttons and links").
describe("PillButton", () => {
  it("is a button that ends in a circular arrow badge", () => {
    const html = renderToStaticMarkup(<PillButton>Request a consultation</PillButton>);

    expect(html).toMatch(/^<button type="button"/);
    expect(html).toContain("Request a consultation");
    expect(html).toContain('data-badge=""');
    expect(html).toContain("rounded-pill");
  });

  it("is dark on a light ground: an ink pill with a white badge", () => {
    const html = renderToStaticMarkup(<PillButton>Request a consultation</PillButton>);

    expect(html).toContain("bg-ink text-paper");
    expect(html).toMatch(/data-badge[^>]*bg-paper text-ink/);
  });

  it("is white on a dark ground: a white pill with an ink badge", () => {
    const html = renderToStaticMarkup(<PillButton tone="onDark">Shop skincare</PillButton>);

    expect(html).toContain("bg-paper text-ink");
    expect(html).toMatch(/data-badge[^>]*bg-ink text-paper/);
  });

  it("is 56 px high on a desktop and 48 px on a phone, with the badge 4 px inside the pill", () => {
    const html = renderToStaticMarkup(<PillButton>Shop skincare</PillButton>);

    expect(html).toContain("h-12");
    expect(html).toContain("min-[900px]:h-primary");
    expect(html).toContain("pl-7 pr-1");
    expect(html).toMatch(/data-badge[^>]*size-10[^>]*min-\[900px\]:size-12/);
  });

  it("turns the badge 45 degrees on hover while one arrow leaves and a second arrives, and stops for reduced motion", () => {
    const html = renderToStaticMarkup(<PillButton>Shop skincare</PillButton>);

    expect(html).toContain("group/pill");
    expect(html).toContain("group-hover/pill:rotate-45");
    expect(html).toContain("motion-reduce:group-hover/pill:rotate-0");
    expect(html.match(/M9\.5 8H16v6\.5/g)).toHaveLength(2);
    expect(html).toContain("group-hover/pill:translate-x-[120%]");
    expect(html).toContain("group-hover/pill:translate-x-0");
  });

  it("squeezes a little when pressed, and has the one focus ring", () => {
    const html = renderToStaticMarkup(<PillButton>Shop skincare</PillButton>);

    expect(html).toContain("press");
    expect(html).toContain("focus-visible:focus-ring");
  });

  it("is a link when it has an address", () => {
    const html = renderToStaticMarkup(<PillButton href="/shop">Shop skincare</PillButton>);

    expect(html).toMatch(/^<a\b[^>]*href="\/shop"/);
    expect(html).not.toContain("<button");
  });

  it("can be a submit button", () => {
    expect(renderToStaticMarkup(<PillButton type="submit">Sign in</PillButton>)).toMatch(/^<button type="submit"/);
  });

  it("holds while it works: a spinner in the badge, aria-busy, and it cannot be pressed twice", () => {
    const html = renderToStaticMarkup(<PillButton loading>Sending</PillButton>);

    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("disabled");
    expect(html).toContain("cursor-progress");
    expect(html).toContain("M12 4a8 8 0 0 1 8 8");
    expect(html).toContain("motion-safe:animate-spin");
    expect(html).toContain("Sending");
  });

  it("can show a cross in its badge instead of the arrow, for a button that says why it cannot be pressed", () => {
    const html = renderToStaticMarkup(<PillButton disabled crossed>Out of stock</PillButton>);

    expect(html).toContain("M6 6 18 18");
    expect(html).toContain("M18 6 6 18");
    expect(html).not.toContain("M8 16 16 8");
    expect(renderToStaticMarkup(<PillButton disabled>Out of stock</PillButton>)).toContain("M8 16 16 8");
  });

  it("goes grey when it is disabled, and says so", () => {
    const html = renderToStaticMarkup(<PillButton disabled>Out of stock</PillButton>);

    expect(html).toContain("disabled");
    expect(html).toContain("bg-line-1");
    expect(html).toContain("text-ink-disabled");
    expect(html).toContain("cursor-not-allowed");
    expect(html).toMatch(/data-badge[^>]*bg-line-2/);
  });

  it("hides the badge from a screen reader: the arrow is decoration", () => {
    expect(renderToStaticMarkup(<PillButton>Shop skincare</PillButton>)).toMatch(/data-badge[^>]*aria-hidden="true"/);
  });
});

describe("PillButton as glass", () => {
  it("is a glass pill with no arrow badge, for a photograph", () => {
    const html = renderToStaticMarkup(<PillButton tone="glass">View treatments</PillButton>);

    expect(html).toContain("glass-photo");
    expect(html).toContain("View treatments");
    expect(html).not.toContain("data-badge");
    expect(html).toContain("px-7");
    expect(html).toContain("min-[900px]:h-primary");
  });
});

describe("PillButton as an outline", () => {
  it("is a white pill with a hairline and no badge, for a second action beside the primary one", () => {
    const html = renderToStaticMarkup(<PillButton tone="outline">Track an order</PillButton>);

    expect(html).toContain("border border-line-1");
    expect(html).toContain("bg-paper");
    expect(html).toContain("text-ink");
    expect(html).toContain("px-6");
    expect(html).not.toContain("data-badge");
    expect(html).toContain("min-[900px]:h-primary");
  });
});

describe("PillButton as an ink outline", () => {
  it("is the outline with an ink line, for 'Continue shopping' beside the primary pill", () => {
    const html = renderToStaticMarkup(<PillButton tone="inkOutline">Continue shopping</PillButton>);

    expect(html).toContain("border border-ink");
    expect(html).toContain("bg-paper");
    expect(html).not.toContain("border-line-1");
    expect(html).not.toContain("data-badge");
    expect(html).toContain("min-[900px]:h-primary");
  });
});

describe("PillButton across a whole row", () => {
  it("fills the width and keeps the badge at the far end (the cart drawer's Checkout)", () => {
    const html = renderToStaticMarkup(<PillButton fullWidth>Checkout</PillButton>);

    expect(html).toContain("w-full justify-between");
  });

  it("is only as wide as its words otherwise", () => {
    expect(renderToStaticMarkup(<PillButton>Checkout</PillButton>)).not.toContain("w-full");
  });
});

describe("RoundArrowButton", () => {
  it("is a 48 px white circle with a hairline, a soft shadow and a chevron, named for a screen reader", () => {
    const html = renderToStaticMarkup(<RoundArrowButton direction="previous" label="Previous product" />);

    expect(html).toContain('aria-label="Previous product"');
    expect(html).toContain("size-12");
    expect(html).toContain("rounded-pill");
    expect(html).toContain("border-line-1");
    expect(html).toContain("bg-paper");
    expect(html).toContain("shadow-elev-1");
    expect(html).toContain("M14.5 5.5 8 12l6.5 6.5");
  });

  it("points right for next", () => {
    expect(renderToStaticMarkup(<RoundArrowButton direction="next" label="Next product" />)).toContain("M9.5 5.5 16 12l-6.5 6.5");
  });

  it("fades and stops answering at the end of the carousel", () => {
    const html = renderToStaticMarkup(<RoundArrowButton direction="next" label="Next product, at the end" disabled />);

    expect(html).toContain("disabled");
    expect(html).toContain("border-line-soft");
    expect(html).toContain("text-ink-faint");
    expect(html).toContain("cursor-not-allowed");
  });

  it("is 44 px at the least to hit, and has the one focus ring", () => {
    const html = renderToStaticMarkup(<RoundArrowButton direction="next" label="Next" />);

    expect(html).toContain("min-h-11");
    expect(html).toContain("focus-visible:focus-ring");
  });
});

describe("TextLink", () => {
  it("is a link that draws its underline from the left", () => {
    const html = renderToStaticMarkup(<TextLink href="/track">Track an order</TextLink>);

    expect(html).toMatch(/^<a\b[^>]*href="\/track"/);
    expect(html).toContain("Track an order");
    expect(html).toContain("link-draw");
    expect(html).toContain("text-ink");
    expect(html).toContain("t-button");
  });

  it("can be the quiet grey", () => {
    expect(renderToStaticMarkup(<TextLink href="/admin/login" tone="muted">Owner sign in</TextLink>)).toContain("text-ink-3");
  });

  it("is 44 px high on a touch screen and has the one focus ring", () => {
    const html = renderToStaticMarkup(<TextLink href="/track">Track an order</TextLink>);

    expect(html).toContain("pointer-coarse:min-h-11");
    expect(html).toContain("focus-visible:focus-ring");
  });
});
