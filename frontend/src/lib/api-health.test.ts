import { afterEach, describe, expect, it, vi } from "vitest";

import { getApiHealth } from "@/lib/api-health";

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>;

function mockFetch(impl: FetchImpl) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("getApiHealth", () => {
  it("returns UP when the API reports status UP", async () => {
    mockFetch(async () => Response.json({ status: "UP" }, { status: 200 }));

    expect(await getApiHealth()).toBe("UP");
  });

  it("returns DOWN when the API answers 503 with status DOWN", async () => {
    mockFetch(async () => Response.json({ status: "DOWN" }, { status: 503 }));

    expect(await getApiHealth()).toBe("DOWN");
  });

  it("returns UNREACHABLE when the request fails", async () => {
    mockFetch(async () => {
      throw new TypeError("fetch failed");
    });

    expect(await getApiHealth()).toBe("UNREACHABLE");
  });

  it("returns UNREACHABLE when the request times out", async () => {
    mockFetch(async () => {
      throw new DOMException("The operation timed out", "TimeoutError");
    });

    expect(await getApiHealth()).toBe("UNREACHABLE");
  });

  it("returns UNREACHABLE when the body is not JSON", async () => {
    mockFetch(async () => new Response("<html>Bad gateway</html>", { status: 502 }));

    expect(await getApiHealth()).toBe("UNREACHABLE");
  });

  it("returns UNREACHABLE when the JSON has no usable status", async () => {
    mockFetch(async () => Response.json({ ok: true }, { status: 200 }));

    expect(await getApiHealth()).toBe("UNREACHABLE");
  });

  it("calls the health endpoint on localhost:8080 by default", async () => {
    delete process.env.API_BASE_URL;
    const fetchMock = mockFetch(async () => Response.json({ status: "UP" }));

    await getApiHealth();

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/actuator/health");
  });

  it("uses API_BASE_URL when it is set", async () => {
    vi.stubEnv("API_BASE_URL", "http://api.example.test");
    const fetchMock = mockFetch(async () => Response.json({ status: "UP" }));

    await getApiHealth();

    expect(fetchMock.mock.calls[0][0]).toBe("http://api.example.test/actuator/health");
  });

  it("never serves a cached answer and never waits forever", async () => {
    const fetchMock = mockFetch(async () => Response.json({ status: "UP" }));

    await getApiHealth();

    const options = fetchMock.mock.calls[0][1];
    expect(options?.cache).toBe("no-store");
    expect(options?.signal).toBeInstanceOf(AbortSignal);
  });
});
