import { beforeEach, describe, expect, it, vi } from "vitest";

import { HeroWithData, TreatmentsWithData, VisitUsWithData } from "@/components/home-with-data";
import { HomeHero, TreatmentsSection, VisitUs } from "@/components/home-sections";
import { loadBusinessDetails } from "@/lib/business-details";
import type { Product, Service } from "@/lib/catalogue";
import { loadServices, loadShopProducts } from "@/lib/shop";

vi.mock("@/lib/shop", () => ({ loadServices: vi.fn(), loadShopProducts: vi.fn() }));
vi.mock("@/lib/business-details", () => ({ loadBusinessDetails: vi.fn() }));

const services = vi.mocked(loadServices);
const products = vi.mocked(loadShopProducts);
const details = vi.mocked(loadBusinessDetails);

function product(id: number, inStock = true): Product {
  return {
    id,
    name: `Product ${id}`,
    description: null,
    howToUse: null,
    sizeLabel: "15 ml",
    price: "2000.00",
    categoryId: 1,
    categoryName: "Serums",
    packagingType: "DROPPER",
    imageUrl: null,
    imageAlt: null,
    inStock,
  };
}

function service(id: number): Service {
  return { id, name: `Service ${id}`, description: null, price: "1000.00", durationMinutes: 30, kind: "TREATMENT" };
}

// The landing page's sections that read from the API. None may break the front door: if the API cannot be reached the hero is drawn
// without its caption, the treatments section still says what it says, and Visit us leaves itself out.
describe("HeroWithData", () => {
  beforeEach(() => products.mockReset());

  it("gives the hero the shop's product count and the pictures of the first three products that can be bought", async () => {
    products.mockResolvedValue({ status: "ready", products: [product(1), product(2, false), product(3), product(4), product(5)] });

    const element = await HeroWithData();

    expect(element.type).toBe(HomeHero);
    expect(element.props.productCount).toBe(5);
    expect(element.props.products.map((p: Product) => p.id)).toEqual([1, 3, 4]);
  });

  it("draws the hero with no caption, rather than failing, when the API cannot be reached", async () => {
    products.mockResolvedValue({ status: "error" });

    const element = await HeroWithData();

    expect(element.type).toBe(HomeHero);
    expect(element.props).toEqual({});
  });
});

describe("TreatmentsWithData", () => {
  beforeEach(() => services.mockReset());

  it("gives the section the services the API sent", async () => {
    services.mockResolvedValue({ status: "ready", services: [service(1), service(2)] });

    const element = await TreatmentsWithData();

    expect(element.type).toBe(TreatmentsSection);
    expect(element.props.services.map((s: Service) => s.id)).toEqual([1, 2]);
  });

  it("gives the section no services, rather than failing, when the API cannot be reached", async () => {
    services.mockResolvedValue({ status: "error" });

    const element = await TreatmentsWithData();

    expect(element.type).toBe(TreatmentsSection);
    expect(element.props.services).toEqual([]);
  });
});

describe("VisitUsWithData", () => {
  beforeEach(() => details.mockReset());

  it("gives the section the details the owner has set", async () => {
    const set = { email: "hello@example.lk", addressLines: ["No. 12"], openingHours: [{ days: "Sunday", hours: "Closed" }] };
    details.mockResolvedValue(set);

    const element = await VisitUsWithData();

    expect(element.type).toBe(VisitUs);
    expect(element.props.details).toEqual(set);
  });
});
