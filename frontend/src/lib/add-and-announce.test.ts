import { describe, expect, it } from "vitest";

import { addAndAnnounce, addFromProductPage } from "@/lib/add-and-announce";
import { MAX_LINES, MAX_QUANTITY_PER_PRODUCT } from "@/lib/cart";
import { createCartStore } from "@/lib/cart-store";
import { createCartUi, type Timers } from "@/lib/cart-ui";
import type { Product } from "@/lib/catalogue";

function product(id: number, name = `Product ${id}`): Product {
  return {
    id, name, description: null, howToUse: null, sizeLabel: "15 ml", price: "2000.00", categoryId: 1, categoryName: "Serums",
    packagingType: "DROPPER", imageUrl: null, imageAlt: null, inStock: true,
  };
}

const NO_TIMERS: Timers = { set: () => 0, clear: () => {} };

function setup() {
  const store = createCartStore(null);
  const ui = createCartUi(NO_TIMERS);
  return { store, ui };
}

// Add to cart on a card of the landing page (the notice says how it went) and on a product page (the notice speaks only for a
// product that went in; the problems are written beside the button).
describe("addAndAnnounce", () => {
  it("puts one in the cart and shows the design's notice", () => {
    const { store, ui } = setup();

    expect(addAndAnnounce(store, ui, product(4, "Alpha Arbutin Serum"), 1)).toBe("added");

    expect(store.getSnapshot().lines.map((line) => [line.product.id, line.quantity])).toEqual([[4, 1]]);
    expect(ui.getSnapshot().toast?.message).toBe("Added to cart — Alpha Arbutin Serum");
  });

  it("adds to what is there when it is pressed again", () => {
    const { store, ui } = setup();

    addAndAnnounce(store, ui, product(4), 1);
    addAndAnnounce(store, ui, product(4), 1);

    expect(store.getSnapshot().lines[0].quantity).toBe(2);
  });

  it("says when the most of that product is reached", () => {
    const { store, ui } = setup();
    store.add(product(4), MAX_QUANTITY_PER_PRODUCT);

    expect(addAndAnnounce(store, ui, product(4, "Serum"), 1)).toBe("capped");

    expect(ui.getSnapshot().toast?.message).toBe("Your cart has the most you can order of Serum (20).");
  });

  it("says when the cart already holds the most different products, and adds nothing", () => {
    const { store, ui } = setup();
    for (let id = 1; id <= MAX_LINES; id++) store.add(product(id), 1);

    expect(addAndAnnounce(store, ui, product(99), 1)).toBe("full");

    expect(ui.getSnapshot().toast?.message).toBe("Your cart is full (20 different products). Remove one to add this.");
    expect(store.getSnapshot().lines.some((line) => line.product.id === 99)).toBe(false);
  });

  it("never puts a price in the cart (rule R7)", () => {
    const { store, ui } = setup();

    addAndAnnounce(store, ui, product(4), 1);

    expect(JSON.stringify(store.getSnapshot())).not.toContain("2000");
  });
});

describe("addFromProductPage", () => {
  it("puts the quantity chosen in the cart and shows the notice for a product that went in", () => {
    const { store, ui } = setup();

    expect(addFromProductPage(store, ui, product(4, "Alpha Arbutin Serum"), 3)).toBe("added");

    expect(store.getSnapshot().lines[0].quantity).toBe(3);
    expect(ui.getSnapshot().toast?.message).toBe("Added to cart — Alpha Arbutin Serum");
  });

  it("shows no notice when the most of the product is reached: that is written beside the button", () => {
    const { store, ui } = setup();
    store.add(product(4), MAX_QUANTITY_PER_PRODUCT);

    expect(addFromProductPage(store, ui, product(4), 1)).toBe("capped");

    expect(ui.getSnapshot().toast).toBeNull();
  });

  it("shows no notice when the cart is full", () => {
    const { store, ui } = setup();
    for (let id = 1; id <= MAX_LINES; id++) store.add(product(id), 1);

    expect(addFromProductPage(store, ui, product(99), 1)).toBe("full");

    expect(ui.getSnapshot().toast).toBeNull();
  });
});
