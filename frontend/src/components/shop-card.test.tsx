import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ShopCardView } from "@/components/shop-card";
import type { Product } from "@/lib/catalogue";
import { findAll } from "@/lib/test-tree";

const SERUM: Product = {
  id: 4,
  name: "Alpha Arbutin Serum",
  description: null,
  howToUse: null,
  sizeLabel: "15 ml",
  price: "2000.00",
  categoryId: 1,
  categoryName: "Serums",
  packagingType: "DROPPER",
  imageUrl: null,
  imageAlt: null,
  inStock: true,
};

const view = (overrides: Partial<Product> = {}, morphing = false) =>
  renderToStaticMarkup(<ShopCardView product={{ ...SERUM, ...overrides }} morphing={morphing} onAdd={() => {}} onOpen={() => {}} />);

// A card of the shop (Public-v2-Shopping, "Shop").
describe("ShopCardView", () => {
  it("shows the name, the size and category, and the price the API sent (rule R7)", () => {
    const html = view();

    expect(html).toContain("Alpha Arbutin Serum");
    expect(html).toContain("15 ml · Serums");
    expect(html).toContain("Rs. 2,000");
    expect(html).not.toContain("Rs. 0");
  });

  it("is a white 8 px card with the board's shadow, that lifts 4 px on hover and stays still for reduced motion", () => {
    const html = view();

    expect(html).toContain("rounded-card bg-paper shadow-[0_4px_14px_rgba(17,17,17,0.06)]");
    expect(html).toContain("hover:-translate-y-1");
    expect(html).toContain("motion-reduce:hover:translate-y-0");
  });

  it("opens the product from the name, and from the picture without making the picture a second stop for the keyboard", () => {
    const html = view();

    expect(html.match(/href="\/shop\/4"/g)).toHaveLength(2);
    expect(html).toMatch(/<a [^>]*tabindex="-1"[^>]*aria-hidden="true"/);
    expect(html).toMatch(/<a [^>]*href="\/shop\/4"[^>]*>Alpha Arbutin Serum</);
  });

  it("gives the name 19 px, an underline that draws, and a 44 px target on a touch screen", () => {
    const html = view();

    expect(html).toMatch(/<a class="link-draw text-\[19px\] font-medium leading-\[27px\][^"]*pointer-coarse:min-h-11[^"]*" href="\/shop\/4">/);
  });

  it("has the Add to cart bar, 48 px, over the bottom of the picture, named for the product", () => {
    const html = view();

    expect(html).toMatch(/<button [^>]*aria-label="Add to cart: Alpha Arbutin Serum"[^>]*>Add to cart<\/button>/);
    expect(html).toMatch(/<button [^>]*class="[^"]*inset-x-0 bottom-0[^"]*h-12[^"]*bg-ink-2/);
  });

  it("hides the bar until hover or the keyboard is in the card, always shows it on a touch screen, and clips it to the picture", () => {
    const html = view();

    expect(html).toContain("translate-y-[110%]");
    expect(html).toContain("group-hover/card:translate-y-0");
    expect(html).toContain("group-focus-within/card:translate-y-0");
    expect(html).toContain("pointer-coarse:translate-y-0");
    expect(html).toMatch(/<div class="relative overflow-hidden"><a /);
  });

  it("has no bar for a product that is out of stock, and says so on the picture", () => {
    const html = view({ inStock: false });

    expect(html).not.toContain("Add to cart");
    expect(html).toContain(">Out of stock<");
  });

  it("is not a link inside a link, or a button inside a link", () => {
    const html = view();

    expect(html).not.toMatch(/<a [^>]*>(?:(?!<\/a>)[\s\S])*<button/);
    expect(html).not.toMatch(/<a [^>]*>(?:(?!<\/a>)[\s\S])*<a /);
  });

  it("puts the morph's name on the picture of the card that was pressed, and on no other", () => {
    expect(view({}, true)).toContain("product-morph");
    expect(view({}, false)).not.toContain("product-morph");
  });

  it("presses Add to cart, and opens the product from either link, through the handlers it is given", () => {
    const onAdd = vi.fn();
    const onOpen = vi.fn();
    const tree = ShopCardView({ product: SERUM, morphing: false, onAdd, onOpen });
    const [button] = findAll(tree, (element) => element.type === "button");
    const links = findAll(tree, (element) => String(element.props.href ?? "") === "/shop/4");

    (button.props.onClick as () => void)();
    for (const link of links) (link.props.onClick as () => void)();

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it("has no first-round tokens", () => {
    expect(view()).not.toMatch(/champagne|espresso|font-display|hairline|uppercase|sand-|ivory/);
  });
});
