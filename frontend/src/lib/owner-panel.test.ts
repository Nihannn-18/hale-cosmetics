import { describe, expect, it } from "vitest";

import type { PackagingType, Product } from "@/lib/catalogue";
import { pickPlates } from "@/lib/owner-panel";

function product(id: number, packagingType: PackagingType): Product {
  return {
    id,
    name: `Product ${id}`,
    description: null,
    howToUse: null,
    sizeLabel: null,
    price: "1000.00",
    categoryId: 1,
    categoryName: "Serums",
    packagingType,
    imageUrl: null,
    imageAlt: null,
    inStock: true,
  };
}

// The owner's sign-in shows a few of the real products as plates. It picks different packaging, so the
// composition has a dropper, a jar and a tube rather than three of the same.
describe("pickPlates", () => {
  it("shows nothing when there are no products", () => {
    expect(pickPlates([])).toEqual([]);
  });

  it("takes the first product of each packaging type, in catalogue order", () => {
    const products = [
      product(1, "DROPPER"),
      product(2, "DROPPER"),
      product(3, "JAR"),
      product(4, "TUBE"),
      product(5, "SOAP"),
    ];

    expect(pickPlates(products).map((p) => p.id)).toEqual([1, 3, 4]);
  });

  it("tops up with other products when there are fewer packaging types than places", () => {
    const products = [product(1, "DROPPER"), product(2, "DROPPER"), product(3, "JAR"), product(4, "DROPPER")];

    expect(pickPlates(products).map((p) => p.id)).toEqual([1, 3, 2]);
  });

  it("returns what it has when the catalogue is smaller than the number of places", () => {
    expect(pickPlates([product(1, "DROPPER"), product(2, "JAR")]).map((p) => p.id)).toEqual([1, 2]);
  });

  it("can be asked for a different number, and leaves the list as it was", () => {
    const products = [product(1, "DROPPER"), product(2, "JAR"), product(3, "TUBE")];
    const before = [...products];

    expect(pickPlates(products, 2).map((p) => p.id)).toEqual([1, 2]);
    expect(products).toEqual(before);
  });
});
