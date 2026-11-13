import { beforeEach, describe, expect, it, vi } from "vitest";

import { FeaturedProducts } from "@/components/home-sections";
import { FeaturedProductsWithData } from "@/components/featured-products-with-data";
import type { Product } from "@/lib/catalogue";
import { loadShopProducts } from "@/lib/shop";

vi.mock("@/lib/shop", () => ({ loadShopProducts: vi.fn() }));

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

const load = vi.mocked(loadShopProducts);

// The home page's product row reads the shop's products. It must never break the front door: if the API cannot be
// reached, the row simply is not shown.
describe("FeaturedProductsWithData", () => {
  beforeEach(() => load.mockReset());

  it("asks the shop for all products and shows the first in-stock ones", async () => {
    load.mockResolvedValue({ status: "ready", products: [product(1, false), product(2), product(3)] });

    const element = await FeaturedProductsWithData();

    expect(load).toHaveBeenCalledWith({});
    expect(element.type).toBe(FeaturedProducts);
    expect(element.props.products.map((p: Product) => p.id)).toEqual([2, 3]);
  });

  it("shows no products, rather than failing, when the API cannot be reached", async () => {
    load.mockResolvedValue({ status: "error" });

    const element = await FeaturedProductsWithData();

    expect(element.type).toBe(FeaturedProducts);
    expect(element.props.products).toEqual([]);
  });
});
