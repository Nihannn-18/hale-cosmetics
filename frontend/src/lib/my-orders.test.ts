import { afterEach, describe, expect, it, vi } from "vitest";

import { HISTORY_PAGE_SIZE, loadMyOrder, loadMyOrders, pagerFor, parsePage } from "@/lib/my-orders";
import { anOrder } from "@/lib/order-fixtures";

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

const ROW = {
  orderNo: "ORD-000123",
  status: "PLACED",
  fulfilmentType: "DELIVERY",
  itemsSummary: "Alpha Arbutin Serum ×2, SPF Cream",
  total: "5750.00",
  createdAt: "2026-11-08T04:00:00Z",
};

const page = (items: unknown[], overrides: Record<string, unknown> = {}) => ({
  items,
  page: 0,
  size: HISTORY_PAGE_SIZE,
  totalItems: items.length,
  totalPages: 1,
  ...overrides,
});

const error = (code: string, status: number) => Response.json({ code, message: "x", fieldErrors: [] }, { status });

describe("loadMyOrders", () => {
  it("asks for the page (counted from 0 for the API) and passes the login cookie on", async () => {
    const fetchMock = mockFetch(async () => Response.json(page([ROW])));

    const result = await loadMyOrders(3);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/me/orders?page=2&size=20");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
    expect(result).toMatchObject({ status: "ready" });
  });

  it("gives the rows and how many pages there are", async () => {
    mockFetch(async () => Response.json(page([ROW], { page: 1, totalItems: 25, totalPages: 2 })));

    expect(await loadMyOrders(2)).toEqual({ status: "ready", orders: [ROW], totalPages: 2 });
  });

  it("sends a login that has lapsed (or an account switched off) to the login page", async () => {
    mockFetch(async () => error("UNAUTHENTICATED", 401));

    await expect(loadMyOrders(1)).rejects.toThrow("NEXT_REDIRECT /account/login");
    expect(redirect).toHaveBeenCalledWith("/account/login");
  });

  it("sends the owner, who has no orders, to the dashboard (403)", async () => {
    mockFetch(async () => error("FORBIDDEN", 403));

    await expect(loadMyOrders(1)).rejects.toThrow("NEXT_REDIRECT /admin");
  });

  it("reports an outage as an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 503 }));

    expect(await loadMyOrders(1)).toEqual({ status: "error" });
  });

  it("reports an answer that is not a page of order rows as an error, and draws nothing from it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => Response.json(page([ROW, { orderNo: "ORD-000124" }])));
    expect(await loadMyOrders(1)).toEqual({ status: "error" });

    mockFetch(async () => Response.json({ hello: "world" }));
    expect(await loadMyOrders(1)).toEqual({ status: "error" });
  });
});

describe("loadMyOrder", () => {
  it("asks for the order by its reference and passes the login cookie on", async () => {
    const fetchMock = mockFetch(async () => Response.json(anOrder()));

    const result = await loadMyOrder("ORD-000123");

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/me/orders/ORD-000123");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
    expect(result).toEqual({ status: "ready", order: anOrder() });
  });

  it("reports an order that is not the customer's, or does not exist, as missing", async () => {
    mockFetch(async () => error("NOT_FOUND", 404));

    expect(await loadMyOrder("ORD-999999")).toEqual({ status: "missing" });
  });

  it("does not ask the API at all about something that cannot be a reference", async () => {
    const fetchMock = mockFetch(async () => Response.json(anOrder()));

    expect(await loadMyOrder("../admin/orders")).toEqual({ status: "missing" });
    expect(await loadMyOrder("ORD 1")).toEqual({ status: "missing" });
    expect(await loadMyOrder("")).toEqual({ status: "missing" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends a lapsed login to the login page and the owner to the dashboard", async () => {
    mockFetch(async () => error("UNAUTHENTICATED", 401));
    await expect(loadMyOrder("ORD-000123")).rejects.toThrow("NEXT_REDIRECT /account/login");

    mockFetch(async () => error("FORBIDDEN", 403));
    await expect(loadMyOrder("ORD-000123")).rejects.toThrow("NEXT_REDIRECT /admin");
  });

  it("reports an outage, or an answer that is not an order, as an error and never as missing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 503 }));
    expect(await loadMyOrder("ORD-000123")).toEqual({ status: "error" });

    mockFetch(async () => Response.json({ hello: "world" }));
    expect(await loadMyOrder("ORD-000123")).toEqual({ status: "error" });
  });
});

// The page is counted from 1 in the address (?page=2) and from 0 in the API.
describe("parsePage", () => {
  it("is 1 when there is nothing, or nothing sensible", () => {
    for (const value of [undefined, "", "0", "-1", "abc", "1.5", "2e3", " 3", "03x"]) {
      expect(parsePage(value), String(value)).toBe(1);
    }
  });

  it("reads a whole number of 1 or more", () => {
    expect(parsePage("1")).toBe(1);
    expect(parsePage("2")).toBe(2);
    expect(parsePage("37")).toBe(37);
  });

  it("takes the first when the address repeats it, and caps an absurd page", () => {
    expect(parsePage(["4", "9"])).toBe(4);
    expect(parsePage("99999999999")).toBe(1);
  });
});

describe("pagerFor with its own addresses", () => {
  const hrefFor = (page: number) => `/somewhere?p=${page}`;

  it("builds the links from the function it is given, for the page before and the page after", () => {
    expect(pagerFor(3, 5, hrefFor)).toEqual({ newer: "/somewhere?p=2", older: "/somewhere?p=4" });
  });

  it("still has no link past either end", () => {
    expect(pagerFor(1, 1, hrefFor)).toEqual({ newer: null, older: null });
    expect(pagerFor(1, 2, hrefFor)).toEqual({ newer: null, older: "/somewhere?p=2" });
    expect(pagerFor(2, 2, hrefFor)).toEqual({ newer: "/somewhere?p=1", older: null });
  });
});

describe("pagerFor", () => {
  it("has no links when everything fits on one page", () => {
    expect(pagerFor(1, 1)).toEqual({ newer: null, older: null });
    expect(pagerFor(1, 0)).toEqual({ newer: null, older: null });
  });

  it("offers older orders from the first page", () => {
    expect(pagerFor(1, 3)).toEqual({ newer: null, older: "/account?page=2" });
  });

  it("offers both in the middle, and the first page's address has no page in it", () => {
    expect(pagerFor(2, 3)).toEqual({ newer: "/account", older: "/account?page=3" });
    expect(pagerFor(3, 4)).toEqual({ newer: "/account?page=2", older: "/account?page=4" });
  });

  it("offers only newer orders on the last page", () => {
    expect(pagerFor(3, 3)).toEqual({ newer: "/account?page=2", older: null });
  });
});
