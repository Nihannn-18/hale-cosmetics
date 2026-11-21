import { describe, expect, it } from "vitest";

import { productFormSchema, serviceFormSchema, toProductRequest, toServiceRequest } from "@/lib/catalogue-forms";
import type { AdminProduct } from "@/lib/admin-types";
import { productFormDefaults } from "@/lib/catalogue-forms";

const validProduct = {
  name: "Alpha Arbutin Serum",
  sizeLabel: "15 ml",
  categoryId: "1",
  packagingType: "DROPPER",
  price: "2000",
  description: "A light serum.",
  howToUse: "Two drops at night.",
  inStock: true,
  active: true,
  photoAlt: "",
};

function problems(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  return Object.fromEntries((result.error?.issues ?? []).map((issue) => [String(issue.path[0]), issue.message]));
}

describe("productFormSchema", () => {
  it("accepts a complete product", () => {
    expect(productFormSchema.safeParse(validProduct).success).toBe(true);
  });

  it("explains every problem next to its field", () => {
    const result = productFormSchema.safeParse({ ...validProduct, name: " ", categoryId: "", packagingType: "", price: "abc" });

    expect(problems(result)).toEqual({
      name: "Enter the product name.",
      categoryId: "Choose a category.",
      packagingType: "Choose how it is packaged.",
      price: "Enter the price in rupees, for example 2000 or 1750.50.",
    });
  });

  it.each(["0", "2000", "1750.5", "1750.50", "9999999999.99"])("accepts the price %s", (price) => {
    expect(productFormSchema.safeParse({ ...validProduct, price }).success).toBe(true);
  });

  it.each(["", "-1", "19.999", "1,000", "Rs. 2000", "1e3", ".5", "12345678901"])("refuses the price %j", (price) => {
    expect(problems(productFormSchema.safeParse({ ...validProduct, price }))).toHaveProperty("price");
  });

  it("limits the lengths like the API", () => {
    expect(problems(productFormSchema.safeParse({ ...validProduct, name: "a".repeat(151) }))).toHaveProperty("name");
    expect(problems(productFormSchema.safeParse({ ...validProduct, sizeLabel: "a".repeat(51) }))).toHaveProperty("sizeLabel");
    expect(problems(productFormSchema.safeParse({ ...validProduct, description: "a".repeat(4001) }))).toHaveProperty("description");
  });
});

describe("toProductRequest", () => {
  it("makes the API's request: the category as a number, text trimmed, the price as typed", () => {
    const request = toProductRequest(productFormSchema.parse({ ...validProduct, name: "  Alpha  ", price: " 1750.5 " }));

    expect(request).toEqual({
      categoryId: 1,
      name: "Alpha",
      description: "A light serum.",
      howToUse: "Two drops at night.",
      sizeLabel: "15 ml",
      packagingType: "DROPPER",
      price: "1750.5",
      inStock: true,
      active: true,
    });
  });

  it("never sends the photo's description with the product", () => {
    expect(toProductRequest(productFormSchema.parse({ ...validProduct, photoAlt: "A jar" }))).not.toHaveProperty("photoAlt");
  });
});

describe("productFormDefaults", () => {
  const product: AdminProduct = {
    id: 4, name: "Alpha Arbutin Serum", description: null, howToUse: null, sizeLabel: null, price: "2000.00",
    categoryId: 1, categoryName: "Serums", packagingType: "DROPPER", imageUrl: null, imageAlt: "An amber bottle",
    inStock: true, active: false,
  };

  it("fills the form from a product, with empty text for what is not set", () => {
    expect(productFormDefaults(product)).toEqual({
      name: "Alpha Arbutin Serum", sizeLabel: "", categoryId: "1", packagingType: "DROPPER", price: "2000.00",
      description: "", howToUse: "", inStock: true, active: false, photoAlt: "An amber bottle",
    });
  });

  it("starts a new product in stock and active, with nothing chosen yet", () => {
    expect(productFormDefaults()).toMatchObject({ name: "", categoryId: "", packagingType: "", price: "", inStock: true, active: true });
  });
});

const validService = { name: "Hydra Facial", description: "A treatment.", price: "15000", durationMinutes: "60", kind: "TREATMENT", active: true };

describe("serviceFormSchema", () => {
  it("accepts a complete service", () => {
    expect(serviceFormSchema.safeParse(validService).success).toBe(true);
  });

  it("explains the problems", () => {
    const result = serviceFormSchema.safeParse({ ...validService, name: "", price: "-5", durationMinutes: "0", kind: "" });

    expect(Object.keys(problems(result)).sort()).toEqual(["durationMinutes", "kind", "name", "price"]);
  });

  it.each(["1", "60", "1440"])("accepts %s minutes", (minutes) => {
    expect(serviceFormSchema.safeParse({ ...validService, durationMinutes: minutes }).success).toBe(true);
  });

  it.each(["0", "1441", "30.5", "abc", ""])("refuses %j minutes", (minutes) => {
    expect(problems(serviceFormSchema.safeParse({ ...validService, durationMinutes: minutes }))).toHaveProperty("durationMinutes");
  });

  it("makes the API's request with the duration as a number", () => {
    expect(toServiceRequest(serviceFormSchema.parse(validService))).toEqual({
      name: "Hydra Facial", description: "A treatment.", price: "15000", durationMinutes: 60, kind: "TREATMENT", active: true,
    });
  });
});
