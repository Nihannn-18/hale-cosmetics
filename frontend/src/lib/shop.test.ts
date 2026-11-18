import { notFound } from "next/navigation";
import { afterEach, describe, expect, it, vi } from "vitest";

import { loadCategories, loadProduct, loadService, loadServices, loadShopProducts } from "@/lib/shop";

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>;

function mockFetch(impl: FetchImpl) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const serum = {
  id: 1,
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

// The shop page shows the designed error state when the API fails, so these helpers turn a failure into
// a value instead of throwing. A thrown error would replace the whole page, chips and search included.
describe("loadShopProducts", () => {
  it("returns the products", async () => {
    mockFetch(async () => Response.json({ items: [serum], page: 0, size: 100, totalItems: 1, totalPages: 1 }));

    expect(await loadShopProducts({})).toEqual({ status: "ready", products: [serum] });
  });

  it("returns an empty list as ready, not as an error", async () => {
    mockFetch(async () => Response.json({ items: [], page: 0, size: 100, totalItems: 0, totalPages: 0 }));

    expect(await loadShopProducts({ q: "nothing" })).toEqual({ status: "ready", products: [] });
  });

  it("returns an error when the API answers with a failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 503 }));

    expect(await loadShopProducts({})).toEqual({ status: "error" });
  });

  it("returns an error when the API cannot be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => {
      throw new TypeError("fetch failed");
    });

    expect(await loadShopProducts({})).toEqual({ status: "error" });
  });

  it("writes the failure to the server log so the developer can see why", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 500 }));

    await loadShopProducts({});

    expect(log).toHaveBeenCalledOnce();
  });
});

describe("loadCategories", () => {
  it("returns the categories", async () => {
    mockFetch(async () => Response.json([{ id: 1, name: "Serums" }]));

    expect(await loadCategories()).toEqual([{ id: 1, name: "Serums" }]);
  });

  it("returns no categories when the API fails, so the page still shows the All chip", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 500 }));

    expect(await loadCategories()).toEqual([]);
  });
});

// A product page has three outcomes. "missing" becomes the designed 404 and "error" becomes the
// error state, so an API outage is never shown to the customer as "this page is not here".
describe("loadProduct", () => {
  it("returns the product", async () => {
    mockFetch(async () => Response.json(serum));

    expect(await loadProduct(1)).toEqual({ status: "ready", product: serum });
  });

  it("returns missing when the API says the product does not exist", async () => {
    mockFetch(async () => Response.json({ code: "NOT_FOUND", message: "x", fieldErrors: [] }, { status: 404 }));

    expect(await loadProduct(99)).toEqual({ status: "missing" });
  });

  it("returns an error, not missing, when the API fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 500 }));

    expect(await loadProduct(1)).toEqual({ status: "error" });
  });

  it("returns an error, not missing, when the API cannot be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => {
      throw new TypeError("fetch failed");
    });

    expect(await loadProduct(1)).toEqual({ status: "error" });
  });
});

// A treatment page has the same three outcomes as a product page.
describe("loadService", () => {
  const hydra = { id: 2, name: "Hydra Facial", description: null, price: "15000.00", durationMinutes: 60, kind: "TREATMENT" };

  it("returns the service", async () => {
    mockFetch(async () => Response.json(hydra));

    expect(await loadService(2)).toEqual({ status: "ready", service: hydra });
  });

  it("returns missing when the API says the service does not exist", async () => {
    mockFetch(async () => Response.json({ code: "NOT_FOUND", message: "x", fieldErrors: [] }, { status: 404 }));

    expect(await loadService(99)).toEqual({ status: "missing" });
  });

  it("returns an error, not missing, when the API fails or cannot be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 500 }));
    expect(await loadService(2)).toEqual({ status: "error" });

    mockFetch(async () => {
      throw new TypeError("fetch failed");
    });
    expect(await loadService(2)).toEqual({ status: "error" });
  });
});

describe("loadServices", () => {
  const consultation = {
    id: 1,
    name: "Consultation",
    description: "A skin assessment.",
    price: "2500.00",
    durationMinutes: 30,
    kind: "CONSULTATION",
  };

  it("returns the services", async () => {
    mockFetch(async () => Response.json([consultation]));

    expect(await loadServices()).toEqual({ status: "ready", services: [consultation] });
  });

  it("returns an error when the API fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 503 }));

    expect(await loadServices()).toEqual({ status: "error" });
  });
});

// The loaders turn API failures into values, but a framework error (see api.test.ts) is not an API failure
// and must reach Next.js, or a page that should render on request could be built ahead of time with an
// empty list baked in.
describe("every loader", () => {
  it.each([
    ["loadShopProducts", () => loadShopProducts({})],
    ["loadCategories", () => loadCategories()],
    ["loadProduct", () => loadProduct(1)],
    ["loadServices", () => loadServices()],
    ["loadService", () => loadService(2)],
  ])("%s lets Next.js's own errors through", async (_name, load) => {
    let frameworkError: unknown;
    try {
      notFound();
    } catch (error) {
      frameworkError = error;
    }
    mockFetch(async () => {
      throw frameworkError;
    });

    await expect(load()).rejects.toBe(frameworkError);
  });
});
