import { describe, expect, it } from "vitest";

import type { Product } from "@/lib/catalogue";
import { featuredProducts } from "@/lib/home";

function product(id: number, inStock = true): Product {
  return {
    id,
    name: `Product ${id}`,
    description: null,
    howToUse: null,
    sizeLabel: null,
    price: "1000.00",
    categoryId: 1,
    categoryName: "Serums",
    packagingType: "DROPPER",
    imageUrl: null,
    imageAlt: null,
    inStock,
  };
}

// The home page's "From the shop" row. The API has no "featured" flag, so this is simply the first few products
// a customer could actually buy, in the shop's own order.
describe("featuredProducts", () => {
  it("takes the first four products by default, in the shop's order", () => {
    const products = [1, 2, 3, 4, 5, 6].map((id) => product(id));

    expect(featuredProducts(products).map((p) => p.id)).toEqual([1, 2, 3, 4]);
  });

  it("skips products that are out of stock", () => {
    const products = [product(1, false), product(2), product(3, false), product(4), product(5)];

    expect(featuredProducts(products).map((p) => p.id)).toEqual([2, 4, 5]);
  });

  it("honours the count it is given", () => {
    const products = [1, 2, 3, 4, 5].map((id) => product(id));

    expect(featuredProducts(products, 2).map((p) => p.id)).toEqual([1, 2]);
  });

  it("returns nothing when there is nothing to show", () => {
    expect(featuredProducts([])).toEqual([]);
    expect(featuredProducts([product(1, false)])).toEqual([]);
  });

  it("does not change the list it is given", () => {
    const products = [product(1, false), product(2)];

    featuredProducts(products);

    expect(products.map((p) => p.id)).toEqual([1, 2]);
  });
});
