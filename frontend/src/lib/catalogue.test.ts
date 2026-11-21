import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { getCategories, getProduct, getProducts, getService, getServices, parseProductId, parseServiceId } from "@/lib/catalogue";
import type { Product, Service } from "@/lib/catalogue";

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>;

function mockFetch(impl: FetchImpl) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function calledUrl(fetchMock: ReturnType<typeof mockFetch>): URL {
  return new URL(fetchMock.mock.calls[0][0]);
}

const serum: Product = {
  id: 4,
  name: "Alpha Arbutin Serum",
  description: "A light serum.",
  howToUse: "Two drops at night.",
  sizeLabel: "15 ml",
  price: "2000.00",
  categoryId: 1,
  categoryName: "Serums",
  packagingType: "DROPPER",
  imageUrl: null,
  imageAlt: null,
  inStock: true,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getProducts", () => {
  it("asks for the biggest page the API allows, so the shop needs no pager yet", async () => {
    const fetchMock = mockFetch(async () => Response.json({ items: [], page: 0, size: 100, totalItems: 0, totalPages: 0 }));

    await getProducts({});

    const url = calledUrl(fetchMock);
    expect(url.pathname).toBe("/api/v1/products");
    expect(url.searchParams.get("size")).toBe("100");
    expect(url.searchParams.has("category")).toBe(false);
    expect(url.searchParams.has("q")).toBe(false);
  });

  it("sends the category id and the search text", async () => {
    const fetchMock = mockFetch(async () => Response.json({ items: [], page: 0, size: 100, totalItems: 0, totalPages: 0 }));

    await getProducts({ category: 3, q: "serum" });

    const url = calledUrl(fetchMock);
    expect(url.searchParams.get("category")).toBe("3");
    expect(url.searchParams.get("q")).toBe("serum");
  });

  it("returns the page envelope as the API sent it", async () => {
    const envelope = { items: [serum], page: 0, size: 100, totalItems: 1, totalPages: 1 };
    mockFetch(async () => Response.json(envelope));

    expect(await getProducts({})).toEqual(envelope);
  });

  it("lets an API failure through so the page can show its error state", async () => {
    mockFetch(async () => new Response("", { status: 503 }));

    await expect(getProducts({})).rejects.toBeInstanceOf(ApiError);
  });
});

describe("getProduct", () => {
  it("returns the product", async () => {
    const fetchMock = mockFetch(async () => Response.json(serum));

    expect(await getProduct(4)).toEqual(serum);
    expect(calledUrl(fetchMock).pathname).toBe("/api/v1/products/4");
  });

  it("returns null when the API says NOT_FOUND, so the page can show its 404", async () => {
    mockFetch(async () => Response.json({ code: "NOT_FOUND", message: "x", fieldErrors: [] }, { status: 404 }));

    expect(await getProduct(99)).toBeNull();
  });

  it("does not hide other failures as a 404", async () => {
    mockFetch(async () => new Response("", { status: 500 }));

    await expect(getProduct(4)).rejects.toBeInstanceOf(ApiError);
  });

  it("does not hide an unreachable API as a 404", async () => {
    mockFetch(async () => {
      throw new TypeError("fetch failed");
    });

    await expect(getProduct(4)).rejects.toBeInstanceOf(ApiError);
  });
});

const hydra: Service = {
  id: 2,
  name: "Hydra Facial",
  description: "A cleansing and hydration treatment.",
  price: "15000.00",
  durationMinutes: 60,
  kind: "TREATMENT",
};

describe("getService", () => {
  it("returns the service", async () => {
    const fetchMock = mockFetch(async () => Response.json(hydra));

    expect(await getService(2)).toEqual(hydra);
    expect(calledUrl(fetchMock).pathname).toBe("/api/v1/services/2");
  });

  it("returns null when the API says NOT_FOUND, so the page can show its 404", async () => {
    mockFetch(async () => Response.json({ code: "NOT_FOUND", message: "x", fieldErrors: [] }, { status: 404 }));

    expect(await getService(99)).toBeNull();
  });

  it("does not hide other failures, or an unreachable API, as a 404", async () => {
    mockFetch(async () => new Response("", { status: 500 }));
    await expect(getService(2)).rejects.toBeInstanceOf(ApiError);

    mockFetch(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(getService(2)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("parseServiceId", () => {
  it("takes a plain id from the address", () => {
    expect(parseServiceId("2")).toBe(2);
    expect(parseServiceId("123")).toBe(123);
  });

  it("refuses anything that cannot be an id, so the page answers 404 without asking the API", () => {
    for (const text of ["", "0", "02", "-1", "1.5", "1e3", "abc", "2 ", " 2", "../2", "2/request", "9999999999999999"]) {
      expect(parseServiceId(text), text).toBeNull();
    }
  });
});

describe("getCategories and getServices", () => {
  it("reads the category list", async () => {
    const fetchMock = mockFetch(async () => Response.json([{ id: 1, name: "Serums" }]));

    expect(await getCategories()).toEqual([{ id: 1, name: "Serums" }]);
    expect(calledUrl(fetchMock).pathname).toBe("/api/v1/categories");
  });

  it("reads every active service, the consultation included, when no kind is given", async () => {
    const fetchMock = mockFetch(async () => Response.json([]));

    await getServices();

    const url = calledUrl(fetchMock);
    expect(url.pathname).toBe("/api/v1/services");
    expect(url.searchParams.has("kind")).toBe(false);
  });
});

describe("parseProductId", () => {
  it.each([
    ["4", 4],
    ["15", 15],
    ["123456789", 123456789],
  ])("reads %s as %i", (text, id) => {
    expect(parseProductId(text)).toBe(id);
  });

  it.each(["", "abc", "0", "-1", "1.5", "007", " 4", "4 ", "4/5", "1e3", "99999999999999999999"])(
    "reads %j as no product",
    (text) => {
      expect(parseProductId(text)).toBeNull();
    },
  );
});
