import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminSearchForm } from "@/components/admin-search-form";

// One tag of the markup, so the test does not depend on the order React writes its attributes in.
const tag = (html: string, pattern: RegExp) => html.match(pattern)?.[0] ?? "";

const form = (props: Partial<Parameters<typeof AdminSearchForm>[0]> = {}) =>
  renderToStaticMarkup(<AdminSearchForm action="/admin/orders" q={undefined} placeholder="Reference, name or phone" label="Search orders" {...props} />);

// The search box of the dashboard's lists (Admin-v2-Core): a round box 38 px high with a magnifying glass.
describe("AdminSearchForm", () => {
  it("is a plain GET form to the list's own address, a search landmark, so it works without a script", () => {
    const opening = tag(form(), /<form [^>]*>/);

    expect(opening).toContain('action="/admin/orders"');
    expect(opening).toContain('method="get"');
    expect(opening).toContain('role="search"');
  });

  it("is a round box, 38 px high (44 on a touch screen), with a hairline that turns ink on focus, as the board draws it", () => {
    const html = form();

    expect(html).toContain("h-[38px]");
    expect(html).toContain("rounded-pill border border-line-2");
    expect(html).toContain("focus-within:border-ink");
    expect(html).toContain("pointer-coarse:h-11");
  });

  it("has a search input with the board's placeholder and a label for a screen reader, and a submit button with a magnifying glass", () => {
    const html = form();

    const input = tag(html, /<input [^>]*type="search"[^>]*>/);

    expect(input).toContain('name="q"');
    expect(input).toContain('placeholder="Reference, name or phone"');
    expect(input).toContain('aria-label="Search orders"');
    expect(tag(html, /<button [^>]*>/)).toContain('aria-label="Search"');
    expect(tag(html, /<button [^>]*>/)).toContain('type="submit"');
    expect(html).toContain("M15.4 15.4 20 20");
  });

  it("shows what was searched for, and limits how much can be typed", () => {
    const html = form({ q: "Nethmi" });

    const input = tag(html, /<input [^>]*type="search"[^>]*>/);

    expect(input).toContain('value="Nethmi"');
    expect(input).toContain('maxLength="100"');
  });

  it("carries another choice of the page through the search, as a hidden field, and none when there is none", () => {
    expect(form({ keep: { name: "status", value: "READY" } })).toContain('<input type="hidden" name="status" value="READY"/>');
    expect(form()).not.toContain('type="hidden"');
  });

  it("uses only the v2 look", () => {
    const html = form();

    for (const old of ["espresso", "champagne", "ivory", "sand-", "hairline", "rounded-[4px]"]) expect(html, old).not.toContain(old);
  });
});
