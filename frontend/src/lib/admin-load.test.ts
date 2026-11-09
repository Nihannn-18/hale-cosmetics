import { afterEach, describe, expect, it, vi } from "vitest";

import { loadAdminCategories, loadAdminProduct, loadAdminProducts, loadAdminService, loadAdminServices } from "@/lib/admin-load";

// Pages run on the server, so the cookie comes from next/headers and a lapsed login becomes a redirect.
const redirect = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT ${path}`);
});

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "the-token" }) }) }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  redirect: (path: string) => redirect(path),
  // Like the real one: Next.js's own errors (a redirect here) go through, anything else is left for the caller.
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && error.message.startsWith("NEXT_REDIRECT")) throw error;
  },
}));

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>;

function mockFetch(impl: FetchImpl) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  redirect.mockClear();
});

const product = { id: 4, name: "Alpha", active: false };

describe("the dashboard's loaders", () => {
  it("ask the owner's endpoint and pass the login cookie on", async () => {
    const fetchMock = mockFetch(async () => Response.json({ items: [product], page: 0, size: 100, totalItems: 1, totalPages: 1 }));

    const result = await loadAdminProducts();

    expect(result).toEqual({ status: "ready", products: [product] });
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/products?size=100");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
  });

  it("send the owner to sign in again when the login has lapsed", async () => {
    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));

    await expect(loadAdminProducts()).rejects.toThrow("NEXT_REDIRECT /admin/login");
    expect(redirect).toHaveBeenCalledWith("/admin/login");
  });

  it("send a customer's login away too (403)", async () => {
    mockFetch(async () => Response.json({ code: "FORBIDDEN", message: "x", fieldErrors: [] }, { status: 403 }));

    await expect(loadAdminServices()).rejects.toThrow("NEXT_REDIRECT /admin/login");
  });

  it("report a missing product or service as missing, so the page can say so", async () => {
    mockFetch(async () => Response.json({ code: "NOT_FOUND", message: "x", fieldErrors: [] }, { status: 404 }));

    expect(await loadAdminProduct(99)).toEqual({ status: "missing" });
    expect(await loadAdminService(99)).toEqual({ status: "missing" });
  });

  it("report an outage as an error, never as missing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 503 }));

    expect(await loadAdminProducts()).toEqual({ status: "error" });
    expect(await loadAdminProduct(4)).toEqual({ status: "error" });
    expect(await loadAdminServices()).toEqual({ status: "error" });
    expect(await loadAdminCategories()).toEqual({ status: "error" });
  });

  it("load categories and a single product", async () => {
    mockFetch(async (url) => Response.json(url.includes("/categories") ? [{ id: 1, name: "Serums", sortOrder: 1 }] : product));

    expect(await loadAdminCategories()).toEqual({ status: "ready", categories: [{ id: 1, name: "Serums", sortOrder: 1 }] });
    expect(await loadAdminProduct(4)).toEqual({ status: "ready", product });
  });
});
