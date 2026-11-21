import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AnimatedPrice } from "@/components/animated-price";
import { FeaturedProductCard, FeaturedProductCardView } from "@/components/featured-product-card";
import { addAndAnnounce } from "@/lib/add-and-announce";
import { browserCartStore } from "@/lib/cart-store";
import { browserCartUi } from "@/lib/cart-ui";
import type { Product } from "@/lib/catalogue";
import { findAll } from "@/lib/test-tree";

vi.mock("@/lib/add-and-announce", () => ({ addAndAnnounce: vi.fn() }));
vi.mock("@/lib/cart-store", () => ({ browserCartStore: vi.fn(() => ({ store: true })) }));
vi.mock("@/lib/cart-ui", () => ({ browserCartUi: vi.fn(() => ({ ui: true })) }));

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

const view = (onAdd = () => {}) => renderToStaticMarkup(<FeaturedProductCardView product={SERUM} onAdd={onAdd} />);

// A card of the landing page's "From the shop": the picture and the name open the product, and a bar slides up over the picture with
// the design's "Add to cart" (Hale Landing.dc.html). The button is its own control beside the links, because a button cannot sit
// inside a link.
describe("FeaturedProductCardView", () => {
  it("shows the product's name, size and category, and the price the API sent", () => {
    const html = view();

    expect(html).toContain("Alpha Arbutin Serum");
    expect(html).toContain("15 ml · Serums");
    expect(html).toContain("Rs. 2,000");
    expect(html).not.toContain("Rs. 0");
  });

  it("opens the product from the name, and from the picture without making the picture a second stop for the keyboard", () => {
    const html = view();

    expect(html.match(/href="\/shop\/4"/g)).toHaveLength(2);
    expect(html).toMatch(/<a [^>]*href="\/shop\/4"[^>]*tabindex="-1"[^>]*aria-hidden="true"|<a [^>]*aria-hidden="true"[^>]*href="\/shop\/4"[^>]*tabindex="-1"|<a [^>]*tabindex="-1"[^>]*aria-hidden="true"/);
    expect(html).toMatch(/<a [^>]*href="\/shop\/4"[^>]*>(?:(?!<\/a>)[\s\S])*Alpha Arbutin Serum/);
  });

  it("has the design's Add to cart bar over the bottom of the picture, with a name for a screen reader that starts with the words on it", () => {
    const html = view();

    expect(html).toMatch(/<button [^>]*aria-label="Add to cart: Alpha Arbutin Serum"[^>]*>Add to cart<\/button>/);
  });

  it("hides the bar until the card is hovered or has the keyboard in it, and always shows it on a touch screen, which cannot hover", () => {
    const html = view();

    expect(html).toContain("translate-y-full");
    expect(html).toContain("group-hover/card:translate-y-0");
    expect(html).toContain("group-focus-within/card:translate-y-0");
    expect(html).toContain("pointer-coarse:translate-y-0");
    // and it does not slide for a person who asked for reduced motion (the bar's own classes, not the name's underline)
    expect(html).toMatch(/<div class="[^"]*translate-y-full[^"]*motion-reduce:transition-none[^"]*">/);
  });

  it("keeps the button big enough to press with a finger", () => {
    expect(view()).toMatch(/<button [^>]*class="[^"]*min-h-\[46px\][^"]*w-full/);
  });

  it("is not a link inside a link, or a button inside a link", () => {
    const html = view();

    expect(html).not.toMatch(/<a [^>]*>(?:(?!<\/a>)[\s\S])*<button/);
    expect(html).not.toMatch(/<a [^>]*>(?:(?!<\/a>)[\s\S])*<a /);
  });

  it("presses Add to cart through the handler it is given", () => {
    const onAdd = vi.fn();
    const tree = FeaturedProductCardView({ product: SERUM, onAdd });
    const [button] = findAll(tree, (element) => element.type === "button");

    (button.props.onClick as () => void)();

    expect(onAdd).toHaveBeenCalledTimes(1);
  });
});

describe("FeaturedProductCardView and the price", () => {
  it("shows the API's price through the counting price, with its own look, and not as a number made here", () => {
    const tree = FeaturedProductCardView({ product: SERUM, onAdd: () => {} });
    const [price] = findAll(tree, (element) => element.type === AnimatedPrice);

    expect(price.props.price).toBe(SERUM.price);
    expect(price.props.className).toBe("whitespace-nowrap text-[15px]");
  });
});

describe("FeaturedProductCard", () => {
  beforeEach(() => vi.mocked(addAndAnnounce).mockReset());

  it("adds one of the product to the browser's cart and announces it", () => {
    const element = FeaturedProductCard({ product: SERUM });

    (element.props.onAdd as () => void)();

    expect(addAndAnnounce).toHaveBeenCalledWith(browserCartStore(), browserCartUi(), SERUM, 1);
  });
});
