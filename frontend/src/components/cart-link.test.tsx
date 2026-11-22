import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CartIcon } from "@/components/cart-link";

// The bag in the header, with the count on it. It is a link to the cart page; a plain click opens the cart drawer.
describe("CartIcon", () => {
  it("links to the cart page", () => {
    expect(renderToStaticMarkup(<CartIcon count={0} />)).toContain('href="/cart"');
  });

  it("is just called Cart when it is empty, and shows no number", () => {
    const html = renderToStaticMarkup(<CartIcon count={0} />);

    expect(html).toContain('aria-label="Cart"');
    expect(html).toMatch(/opacity-0/);
  });

  it("says how many items are in it, in words for a screen reader and as a number on the bag", () => {
    const html = renderToStaticMarkup(<CartIcon count={3} />);

    expect(html).toContain('aria-label="Cart, 3 items"');
    expect(html).toMatch(/>3</);
    expect(html).not.toMatch(/opacity-0/);
  });

  it("keeps its visible words inside its name, with a space between the word and the count (WCAG 2.5.3, found by axe)", () => {
    const html = renderToStaticMarkup(<CartIcon count={1} />);

    expect(html).toMatch(/Cart<\/span> <span/);
    expect(html).toContain('aria-label="Cart, 1 item"');
  });

  it("says one item in the singular", () => {
    expect(renderToStaticMarkup(<CartIcon count={1} />)).toContain('aria-label="Cart, 1 item"');
  });

  it("shows nothing about a count it does not know yet (before the page has read the cart)", () => {
    const html = renderToStaticMarkup(<CartIcon count={null} />);

    expect(html).toContain('aria-label="Cart"');
    expect(html).toMatch(/opacity-0/);
  });

  it("tells a screen reader that it opens a dialog, when there is a drawer on the page", () => {
    expect(renderToStaticMarkup(<CartIcon count={1} drawer />)).toContain('aria-haspopup="dialog"');
    expect(renderToStaticMarkup(<CartIcon count={1} />)).not.toContain("aria-haspopup");
  });

  it("passes a click to the handler it is given, and keeps its address for a browser without scripts", () => {
    const onOpen = () => {};
    const link = CartIcon({ count: 1, drawer: true, onOpen });

    expect(link.props.onClick).toBe(onOpen);
    expect(link.props.href).toBe("/cart");
  });

  it("keeps a big count short", () => {
    expect(renderToStaticMarkup(<CartIcon count={120} />)).toContain(">99+<");
  });
});
