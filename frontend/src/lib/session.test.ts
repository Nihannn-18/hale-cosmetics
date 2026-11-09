import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { fetchSession } from "@/lib/session";

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>;

function mockFetch(impl: FetchImpl) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const owner = { userId: 1, role: "OWNER", email: "owner@hale.local", customerId: null, fullName: null };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// Pages run on the server, where the browser's cookie is not sent to the API by itself. The session is found by
// passing the login cookie on to GET /auth/me.
describe("fetchSession", () => {
  it("asks the API who this is, passing the login cookie on", async () => {
    const fetchMock = mockFetch(async () => Response.json(owner));

    const session = await fetchSession("hale_session=the-token");

    expect(session).toEqual(owner);
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/auth/me");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
  });

  it("does not bother the API when there is no login cookie", async () => {
    const fetchMock = mockFetch(async () => Response.json(owner));

    expect(await fetchSession(undefined)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is null when the API says the login is not valid (expired, tampered, switched off)", async () => {
    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));

    expect(await fetchSession("hale_session=old")).toBeNull();
  });

  it("does not call an outage 'logged out': the error goes up to the page", async () => {
    mockFetch(async () => new Response("", { status: 503 }));

    await expect(fetchSession("hale_session=t")).rejects.toBeInstanceOf(ApiError);
  });
});
