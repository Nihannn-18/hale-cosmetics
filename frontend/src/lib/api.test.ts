import { notFound } from "next/navigation";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, apiGet } from "@/lib/api";

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>;

function mockFetch(impl: FetchImpl) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function calledUrl(fetchMock: ReturnType<typeof mockFetch>): URL {
  return new URL(fetchMock.mock.calls[0][0]);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("apiGet", () => {
  it("calls /api/v1 on localhost:8080 by default", async () => {
    delete process.env.API_BASE_URL;
    const fetchMock = mockFetch(async () => Response.json([]));

    await apiGet("/categories");

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/categories");
  });

  it("uses API_BASE_URL, with or without a trailing slash", async () => {
    vi.stubEnv("API_BASE_URL", "http://api.example.test/");
    const fetchMock = mockFetch(async () => Response.json([]));

    await apiGet("/categories");

    expect(fetchMock.mock.calls[0][0]).toBe("http://api.example.test/api/v1/categories");
  });

  it("sends query values, encoded, and leaves out undefined ones", async () => {
    const fetchMock = mockFetch(async () => Response.json({}));

    await apiGet("/products", { q: "a&b 100%", category: 3, page: undefined });

    const url = calledUrl(fetchMock);
    expect(url.searchParams.get("q")).toBe("a&b 100%");
    expect(url.searchParams.get("category")).toBe("3");
    expect(url.searchParams.has("page")).toBe(false);
  });

  it("never serves a cached answer and never waits forever", async () => {
    const fetchMock = mockFetch(async () => Response.json([]));

    await apiGet("/categories");

    const options = fetchMock.mock.calls[0][1];
    expect(options?.cache).toBe("no-store");
    expect(options?.signal).toBeInstanceOf(AbortSignal);
  });

  it("passes a Cookie header on when asked to, and sends none otherwise", async () => {
    const fetchMock = mockFetch(async () => Response.json([]));

    await apiGet("/auth/me", {}, { cookie: "hale_session=abc" });
    await apiGet("/categories");

    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=abc");
    expect((fetchMock.mock.calls[1][1]?.headers as Record<string, string>).Cookie).toBeUndefined();
  });

  it("returns the parsed JSON body", async () => {
    mockFetch(async () => Response.json([{ id: 1, name: "Serums" }]));

    expect(await apiGet("/categories")).toEqual([{ id: 1, name: "Serums" }]);
  });

  it("throws an ApiError with the status and code from the API's error shape", async () => {
    mockFetch(async () =>
      Response.json({ code: "NOT_FOUND", message: "That product does not exist.", fieldErrors: [] }, { status: 404 }),
    );

    const error = await apiGet("/products/99").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, code: "NOT_FOUND" });
  });

  it("throws an ApiError with only a status when the error body is not JSON", async () => {
    mockFetch(async () => new Response("<html>Bad gateway</html>", { status: 502 }));

    const error = await apiGet("/categories").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 502, code: undefined });
  });

  it("throws an ApiError without a status when the API cannot be reached", async () => {
    mockFetch(async () => {
      throw new TypeError("fetch failed");
    });

    const error = await apiGet("/categories").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: undefined });
  });

  // While Next.js decides whether a page can be built ahead of time, a no-store fetch throws one of its own
  // errors to say "this page is dynamic". Calling that "the API could not be reached" would hide it from
  // Next.js. notFound() throws the same kind of framework error, so it stands in for it here.
  it("lets Next.js's own errors through instead of calling them an unreachable API", async () => {
    let frameworkError: unknown;
    try {
      notFound();
    } catch (error) {
      frameworkError = error;
    }
    mockFetch(async () => {
      throw frameworkError;
    });

    await expect(apiGet("/categories")).rejects.toBe(frameworkError);
  });

  it("throws an ApiError when a successful answer is not JSON", async () => {
    mockFetch(async () => new Response("<html>hello</html>", { status: 200 }));

    await expect(apiGet("/categories")).rejects.toBeInstanceOf(ApiError);
  });
});
