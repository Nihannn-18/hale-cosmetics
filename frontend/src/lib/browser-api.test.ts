import { describe, expect, it, vi } from "vitest";

import { postJson, readCookie, type BrowserEnv } from "@/lib/browser-api";

describe("readCookie", () => {
  it("finds a cookie among several", () => {
    expect(readCookie("XSRF-TOKEN", "a=1; XSRF-TOKEN=abc123; b=2")).toBe("abc123");
  });

  it("returns null when the cookie is not there", () => {
    expect(readCookie("XSRF-TOKEN", "a=1; b=2")).toBeNull();
    expect(readCookie("XSRF-TOKEN", "")).toBeNull();
  });

  it("does not mistake a longer cookie name for the one asked for", () => {
    expect(readCookie("TOKEN", "XSRF-TOKEN=abc")).toBeNull();
  });
});

// A stand-in for the browser: a cookie jar the "server" can add the CSRF cookie to, and a fetch that records calls.
function fakeBrowser(options: { csrfCookieAlreadySet?: boolean; answer?: () => Response } = {}) {
  let cookies = options.csrfCookieAlreadySet ? "XSRF-TOKEN=existing-token" : "";
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchImpl = vi.fn(async (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    if (url.endsWith("/auth/me")) {
      cookies = "XSRF-TOKEN=fresh-token";
      return Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 });
    }
    return options.answer ? options.answer() : Response.json({ ok: true });
  });
  const env: BrowserEnv = { fetch: fetchImpl, cookies: () => cookies, apiBaseUrl: "http://api.test" };
  return { env, calls };
}

describe("postJson", () => {
  it("sends the CSRF token it already has, with credentials, as JSON", async () => {
    const { env, calls } = fakeBrowser({ csrfCookieAlreadySet: true });

    const result = await postJson("/auth/login", { email: "a@b.lk" }, env);

    expect(result).toEqual({ ok: true, status: 200, data: { ok: true } });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("http://api.test/api/v1/auth/login");
    expect(calls[0].init.method).toBe("POST");
    expect(calls[0].init.credentials).toBe("include");
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers["X-XSRF-TOKEN"]).toBe("existing-token");
    expect(headers["Content-Type"]).toBe("application/json");
    expect(calls[0].init.body).toBe('{"email":"a@b.lk"}');
  });

  it("asks the API for a CSRF cookie first when the browser has none", async () => {
    const { env, calls } = fakeBrowser();

    await postJson("/auth/login", {}, env);

    expect(calls.map((call) => call.url)).toEqual(["http://api.test/api/v1/auth/me", "http://api.test/api/v1/auth/login"]);
    expect(calls[0].init.credentials).toBe("include");
    expect((calls[1].init.headers as Record<string, string>)["X-XSRF-TOKEN"]).toBe("fresh-token");
  });

  it("returns the API's error shape for a failed request", async () => {
    const error = { code: "EMAIL_TAKEN", message: "An account with that email already exists.", fieldErrors: [] };
    const { env } = fakeBrowser({ csrfCookieAlreadySet: true, answer: () => Response.json(error, { status: 409 }) });

    expect(await postJson("/auth/register", {}, env)).toEqual({ ok: false, status: 409, error });
  });

  it("carries the field errors of a validation failure", async () => {
    const error = {
      code: "VALIDATION_FAILED",
      message: "Some values are not valid.",
      fieldErrors: [{ field: "phone", message: "Enter a Sri Lankan phone number." }],
    };
    const { env } = fakeBrowser({ csrfCookieAlreadySet: true, answer: () => Response.json(error, { status: 400 }) });

    const result = await postJson("/auth/register", {}, env);

    expect(result).toMatchObject({ ok: false, status: 400, error: { fieldErrors: [{ field: "phone" }] } });
  });

  it("reports how long to wait when the API says 429", async () => {
    const error = { code: "RATE_LIMITED", message: "Too many attempts.", fieldErrors: [] };
    const { env } = fakeBrowser({
      csrfCookieAlreadySet: true,
      answer: () => Response.json(error, { status: 429, headers: { "Retry-After": "42" } }),
    });

    expect(await postJson("/auth/login", {}, env)).toMatchObject({ ok: false, status: 429, retryAfterSeconds: 42 });
  });

  it("returns no data for 204 No Content", async () => {
    const { env } = fakeBrowser({ csrfCookieAlreadySet: true, answer: () => new Response(null, { status: 204 }) });

    expect(await postJson("/auth/logout", {}, env)).toEqual({ ok: true, status: 204, data: undefined });
  });

  it("turns an answer that is not the API's error shape into a plain message", async () => {
    const { env } = fakeBrowser({ csrfCookieAlreadySet: true, answer: () => new Response("<html>Bad gateway</html>", { status: 502 }) });

    const result = await postJson("/auth/login", {}, env);

    expect(result).toMatchObject({ ok: false, status: 502, error: { code: "UNKNOWN", fieldErrors: [] } });
  });

  it("says so, and does not throw, when the server cannot be reached", async () => {
    const env: BrowserEnv = {
      fetch: vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
      cookies: () => "XSRF-TOKEN=t",
      apiBaseUrl: "http://api.test",
    };

    const result = await postJson("/auth/login", {}, env);

    expect(result).toMatchObject({ ok: false, status: 0, error: { code: "NETWORK_ERROR" } });
  });
});
