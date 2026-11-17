import { describe, expect, it } from "vitest";

import {
  EMPTY_CART,
  MAX_LINES,
  MAX_QUANTITY_PER_PRODUCT,
  addToCart,
  countItems,
  parseCart,
  removeLine,
  serialiseCart,
  setQuantity,
  toCartProduct,
  toQuoteItems,
  type Cart,
  type CartProduct,
} from "@/lib/cart";
import type { Product } from "@/lib/catalogue";

function product(id: number, overrides: Partial<CartProduct> = {}): CartProduct {
  return {
    id,
    name: `Product ${id}`,
    sizeLabel: "15 ml",
    categoryName: "Serums",
    packagingType: "DROPPER",
    imageUrl: null,
    imageAlt: null,
    ...overrides,
  };
}

function cartOf(...lines: [number, number][]): Cart {
  return { lines: lines.map(([id, quantity]) => ({ product: product(id), quantity })) };
}

// The cart is kept in the browser and holds only what the page needs to draw a line (the name, size and picture) and how
// many. It never holds a price: every price and total comes from the API's quote (rule R7), so there is nothing in it to
// tamper with.
describe("addToCart", () => {
  it("adds a new product as a new line", () => {
    const { cart, outcome } = addToCart(EMPTY_CART, product(4), 2);

    expect(outcome).toBe("added");
    expect(cart.lines).toEqual([{ product: product(4), quantity: 2 }]);
  });

  it("adds to the quantity when the product is already in the cart", () => {
    const { cart, outcome } = addToCart(cartOf([4, 2]), product(4), 3);

    expect(outcome).toBe("added");
    expect(cart.lines).toHaveLength(1);
    expect(cart.lines[0].quantity).toBe(5);
  });

  it("keeps lines in the order they were first added", () => {
    let cart = EMPTY_CART;
    cart = addToCart(cart, product(7), 1).cart;
    cart = addToCart(cart, product(3), 1).cart;
    cart = addToCart(cart, product(7), 1).cart;

    expect(cart.lines.map((line) => line.product.id)).toEqual([7, 3]);
  });

  it("never lets one product pass the most the shop sells of it, and says so", () => {
    const { cart, outcome } = addToCart(cartOf([4, 18]), product(4), 5);

    expect(MAX_QUANTITY_PER_PRODUCT).toBe(20);
    expect(outcome).toBe("capped");
    expect(cart.lines[0].quantity).toBe(20);
  });

  it("caps a first add that is already too many", () => {
    const { cart, outcome } = addToCart(EMPTY_CART, product(4), 25);

    expect(outcome).toBe("capped");
    expect(cart.lines[0].quantity).toBe(20);
  });

  it("changes nothing, and says so, when the product is already at the most", () => {
    const before = cartOf([4, 20]);

    const { cart, outcome } = addToCart(before, product(4), 1);

    expect(outcome).toBe("capped");
    expect(cart).toBe(before);
  });

  it("refuses a new product once the cart has the most different products an order can hold", () => {
    const full: Cart = { lines: Array.from({ length: MAX_LINES }, (_, i) => ({ product: product(i + 1), quantity: 1 })) };

    const { cart, outcome } = addToCart(full, product(99), 1);

    expect(MAX_LINES).toBe(20);
    expect(outcome).toBe("full");
    expect(cart).toBe(full);
  });

  it("still lets a full cart add more of a product it already has", () => {
    const full: Cart = { lines: Array.from({ length: MAX_LINES }, (_, i) => ({ product: product(i + 1), quantity: 1 })) };

    const { cart, outcome } = addToCart(full, product(5), 2);

    expect(outcome).toBe("added");
    expect(cart.lines.find((line) => line.product.id === 5)?.quantity).toBe(3);
  });

  it("treats a quantity below one, or a fraction, as sensible whole numbers", () => {
    expect(addToCart(EMPTY_CART, product(1), 0).cart.lines[0].quantity).toBe(1);
    expect(addToCart(EMPTY_CART, product(1), -4).cart.lines[0].quantity).toBe(1);
    expect(addToCart(EMPTY_CART, product(1), 2.9).cart.lines[0].quantity).toBe(2);
    expect(addToCart(EMPTY_CART, product(1), Number.NaN).cart.lines[0].quantity).toBe(1);
  });

  it("refreshes the name and picture when the product is added again", () => {
    const { cart } = addToCart(cartOf([4, 1]), product(4, { name: "Renamed Serum", imageUrl: "https://x.test/a.jpg" }), 1);

    expect(cart.lines[0].product.name).toBe("Renamed Serum");
    expect(cart.lines[0].product.imageUrl).toBe("https://x.test/a.jpg");
  });

  it("does not change the cart it was given", () => {
    const before = cartOf([4, 2]);
    const snapshot = JSON.stringify(before);

    addToCart(before, product(4), 3);
    addToCart(before, product(9), 1);

    expect(JSON.stringify(before)).toBe(snapshot);
  });
});

describe("setQuantity", () => {
  it("sets the quantity of a line", () => {
    expect(setQuantity(cartOf([4, 2], [9, 1]), 9, 6).lines.map((l) => l.quantity)).toEqual([2, 6]);
  });

  it("removes the line at zero or below", () => {
    expect(setQuantity(cartOf([4, 2], [9, 1]), 4, 0).lines.map((l) => l.product.id)).toEqual([9]);
    expect(setQuantity(cartOf([4, 2]), 4, -3).lines).toEqual([]);
  });

  it("never goes above the most one product can be ordered", () => {
    expect(setQuantity(cartOf([4, 2]), 4, 99).lines[0].quantity).toBe(20);
  });

  it("returns the very same cart for a product that is not in it", () => {
    const before = cartOf([4, 2]);

    expect(setQuantity(before, 77, 3)).toBe(before);
  });
});

describe("removeLine and countItems", () => {
  it("removes one product and leaves the rest", () => {
    expect(removeLine(cartOf([4, 2], [9, 1]), 4).lines.map((l) => l.product.id)).toEqual([9]);
  });

  it("returns the very same cart when the product is not in it", () => {
    const before = cartOf([4, 2]);

    expect(removeLine(before, 77)).toBe(before);
  });

  it("gives the one shared empty cart when the last line goes", () => {
    expect(removeLine(cartOf([4, 2]), 4)).toBe(EMPTY_CART);
    expect(setQuantity(cartOf([4, 2]), 4, 0)).toBe(EMPTY_CART);
  });

  it("counts the items in the cart, not the lines (that is the number on the cart icon)", () => {
    expect(countItems(cartOf([4, 2], [9, 3]))).toBe(5);
    expect(countItems(EMPTY_CART)).toBe(0);
  });
});

describe("toQuoteItems", () => {
  it("is what POST /orders/quote wants: product ids and quantities, and nothing else", () => {
    const items = toQuoteItems(cartOf([4, 2], [9, 1]));

    expect(items).toEqual([
      { productId: 4, quantity: 2 },
      { productId: 9, quantity: 1 },
    ]);
  });
});

describe("toCartProduct", () => {
  it("keeps what is needed to draw a line and leaves the price, the stock and the long texts behind", () => {
    const full: Product = {
      id: 4,
      name: "Alpha Arbutin Serum",
      description: "A long description",
      howToUse: "Two drops",
      sizeLabel: "15 ml",
      price: "2000.00",
      categoryId: 1,
      categoryName: "Serums",
      packagingType: "DROPPER",
      imageUrl: null,
      imageAlt: null,
      inStock: true,
    };

    const kept = toCartProduct(full);

    expect(Object.keys(kept).sort()).toEqual(
      ["categoryName", "id", "imageAlt", "imageUrl", "name", "packagingType", "sizeLabel"].sort(),
    );
    expect(JSON.stringify(kept)).not.toContain("2000");
  });
});

describe("serialiseCart and parseCart", () => {
  it("round-trips a cart", () => {
    const cart = cartOf([4, 2], [9, 7]);

    expect(parseCart(serialiseCart(cart))).toEqual(cart);
  });

  it("starts empty when nothing was saved", () => {
    expect(parseCart(null)).toEqual(EMPTY_CART);
    expect(parseCart("")).toEqual(EMPTY_CART);
  });

  it("starts empty, and never throws, when the saved text is not a cart at all", () => {
    for (const bad of ["not json", "{", "[]", "null", "42", '"text"', '{"version":2,"lines":[]}', '{"version":1}', '{"lines":[]}']) {
      expect(parseCart(bad), bad).toEqual(EMPTY_CART);
    }
  });

  it("does not read a cart saved by another version of the page, even one with good lines in it", () => {
    const good = { product: product(4), quantity: 2 };

    expect(parseCart(JSON.stringify({ version: 2, lines: [good] }))).toEqual(EMPTY_CART);
    expect(parseCart(JSON.stringify({ lines: [good] }))).toEqual(EMPTY_CART);
    expect(parseCart(JSON.stringify({ version: 1, lines: [good] })).lines).toEqual([good]);
  });

  it("drops a line that is damaged and keeps the good ones", () => {
    const good = { product: product(4), quantity: 2 };
    const raw = JSON.stringify({
      version: 1,
      lines: [
        good,
        { product: product(5), quantity: "two" },
        { product: { ...product(6), packagingType: "BOTTLE" }, quantity: 1 },
        { product: { ...product(7), name: "" }, quantity: 1 },
        { product: { ...product(8), id: -3 }, quantity: 1 },
        { product: { ...product(10), id: 0 }, quantity: 1 },
        { product: product(9), quantity: 0 },
        { quantity: 1 },
        "text",
        null,
      ],
    });

    expect(parseCart(raw).lines).toEqual([good]);
  });

  it("keeps a quantity within what an order can hold and drops a repeated product", () => {
    const raw = JSON.stringify({
      version: 1,
      lines: [
        { product: product(4), quantity: 500 },
        { product: product(4), quantity: 3 },
      ],
    });

    const cart = parseCart(raw);

    expect(cart.lines).toHaveLength(1);
    expect(cart.lines[0].quantity).toBe(20);
  });

  it("keeps no more lines than an order can hold", () => {
    const raw = JSON.stringify({
      version: 1,
      lines: Array.from({ length: 30 }, (_, i) => ({ product: product(i + 1), quantity: 1 })),
    });

    expect(parseCart(raw).lines).toHaveLength(MAX_LINES);
  });

  it("only trusts a picture address that is a web address or a path on this site", () => {
    const withImage = (imageUrl: unknown) =>
      parseCart(JSON.stringify({ version: 1, lines: [{ product: { ...product(4), imageUrl }, quantity: 1 }] })).lines;

    expect(withImage("https://cdn.test/a.jpg")).toHaveLength(1);
    expect(withImage("http://localhost:8080/media/a.jpg")).toHaveLength(1);
    expect(withImage("/media/a.jpg")).toHaveLength(1);
    expect(withImage(null)).toHaveLength(1);
    expect(withImage("javascript:alert(1)")).toHaveLength(0);
    expect(withImage("//evil.test/a.jpg")).toHaveLength(0);
    expect(withImage(42)).toHaveLength(0);
  });

  it("never saves a price, even if a caller smuggles one into a product", () => {
    const sneaky = { ...product(4), price: "1.00" } as CartProduct;

    const raw = serialiseCart({ lines: [{ product: sneaky, quantity: 1 }] });

    // The saved text itself, not just what reading it back picks out, must have no price in it.
    expect(raw).not.toContain("price");
    expect(raw).not.toContain("1.00");
    expect(parseCart(raw).lines[0].product).toEqual(product(4));
  });
});
