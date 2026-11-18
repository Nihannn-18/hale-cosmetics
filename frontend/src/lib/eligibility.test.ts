import { afterEach, describe, expect, it, vi } from "vitest";

import { gateFor, loadGate, loadMyEligibility, looksLikeEligibility, type Eligibility, type MyEligibility } from "@/lib/eligibility";
import type { Session } from "@/lib/session";

const redirect = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT ${path}`);
});

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "the-token" }) }) }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  redirect: (path: string) => redirect(path),
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && error.message.startsWith("NEXT_REDIRECT")) throw error;
  },
}));

function mockFetch(impl: (input: string, init?: RequestInit) => Promise<Response>) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  redirect.mockClear();
});

const ELIGIBLE: Eligibility = { eligible: true, reason: null, decidedAt: "2026-10-28T09:30:00Z" };

// GET /me/eligibility (rule R1): the category of the owner's decision and, when eligible, when it was recorded. The API
// enforces the rule; the page only shows what it says.
describe("looksLikeEligibility", () => {
  it("accepts an eligible answer with its date, and every reason a customer can be refused for", () => {
    expect(looksLikeEligibility(ELIGIBLE)).toBe(true);
    for (const reason of ["NO_CONSULTATION", "NOT_SUITABLE", "FOLLOW_UP_NEEDED", "REVOKED"]) {
      expect(looksLikeEligibility({ eligible: false, reason }), reason).toBe(true);
    }
  });

  it("accepts an eligible answer with no date, as an older API would send", () => {
    expect(looksLikeEligibility({ eligible: true, reason: null })).toBe(true);
  });

  it("refuses anything else, so a page never draws a gate from something that is not one", () => {
    const bad: unknown[] = [
      null,
      "eligible",
      [],
      {},
      { eligible: "yes", reason: null },
      { eligible: true },
      { eligible: true, reason: "NO_CONSULTATION" },
      { eligible: false, reason: null },
      { eligible: false, reason: "SOMETHING_ELSE" },
      { eligible: false },
      { eligible: true, reason: null, decidedAt: 5 },
    ];
    for (const value of bad) expect(looksLikeEligibility(value), JSON.stringify(value)).toBe(false);
  });
});

describe("loadMyEligibility", () => {
  it("asks the customer's own endpoint and passes the login cookie on", async () => {
    const fetchMock = mockFetch(async () => Response.json(ELIGIBLE));

    const result = await loadMyEligibility();

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/me/eligibility");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
    expect(result).toEqual({ status: "ready", eligibility: ELIGIBLE });
  });

  it("gives back a refusal as it is", async () => {
    mockFetch(async () => Response.json({ eligible: false, reason: "FOLLOW_UP_NEEDED" }));

    expect(await loadMyEligibility()).toEqual({ status: "ready", eligibility: { eligible: false, reason: "FOLLOW_UP_NEEDED" } });
  });

  it("sends a lapsed login to the login page and the owner to the dashboard", async () => {
    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));
    await expect(loadMyEligibility()).rejects.toThrow("NEXT_REDIRECT /account/login");

    mockFetch(async () => Response.json({ code: "FORBIDDEN", message: "x", fieldErrors: [] }, { status: 403 }));
    await expect(loadMyEligibility()).rejects.toThrow("NEXT_REDIRECT /admin");
  });

  it("reports an outage, or an answer that is not an eligibility, as an error, never as locked or open", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 503 }));
    expect(await loadMyEligibility()).toEqual({ status: "error" });

    mockFetch(async () => Response.json({ hello: "world" }));
    expect(await loadMyEligibility()).toEqual({ status: "error" });

    mockFetch(async () => {
      throw new TypeError("fetch failed");
    });
    expect(await loadMyEligibility()).toEqual({ status: "error" });
  });
});

// What the treatment page shows in place of the design's two states (locked, open): who is asking and what the API said.
describe("gateFor", () => {
  it("is open with the date for an eligible customer", () => {
    expect(gateFor({ loggedIn: true, result: { status: "ready", eligibility: ELIGIBLE } })).toEqual({
      kind: "open",
      decidedAt: "2026-10-28T09:30:00Z",
    });
  });

  it("is open with no date when the API sent none", () => {
    expect(gateFor({ loggedIn: true, result: { status: "ready", eligibility: { eligible: true, reason: null } } })).toEqual({ kind: "open" });
  });

  it("is locked, with the reason, for a customer who is refused", () => {
    for (const reason of ["NO_CONSULTATION", "NOT_SUITABLE", "FOLLOW_UP_NEEDED", "REVOKED"] as const) {
      expect(gateFor({ loggedIn: true, result: { status: "ready", eligibility: { eligible: false, reason } } }), reason).toEqual({
        kind: "locked",
        reason,
      });
    }
  });

  it("is the guest's gate for someone who is not logged in: a guest can never request a treatment", () => {
    expect(gateFor({ loggedIn: false })).toEqual({ kind: "guest" });
  });

  it("is unknown, and neither locked nor open, when the API could not be asked", () => {
    expect(gateFor({ loggedIn: true, result: { status: "error" } })).toEqual({ kind: "unknown" });
  });
});

const customer = (): Session => ({ userId: 2, role: "CUSTOMER", email: "n@example.lk", customerId: 5, fullName: "Nimali" });
const owner = (): Session => ({ userId: 1, role: "OWNER", email: "owner@example.lk", customerId: null, fullName: null });

// What the treatment page asks before it draws the gate: who is looking and, for a customer, what the API says.
describe("loadGate", () => {
  const ready: MyEligibility = { status: "ready", eligibility: ELIGIBLE };

  it("is the guest's gate for someone who is not logged in, and asks the API nothing", async () => {
    const eligibility = vi.fn(async () => ready);

    expect(await loadGate({ session: async () => null, eligibility })).toEqual({ kind: "guest" });
    expect(eligibility).not.toHaveBeenCalled();
  });

  it("is the guest's gate for the owner too, who cannot request a treatment, and asks the API nothing", async () => {
    const eligibility = vi.fn(async () => ready);

    expect(await loadGate({ session: async () => owner(), eligibility })).toEqual({ kind: "guest" });
    expect(eligibility).not.toHaveBeenCalled();
  });

  it("asks for a customer, and shows the API's answer: open, or locked with its reason", async () => {
    expect(await loadGate({ session: async () => customer(), eligibility: async () => ready })).toEqual({
      kind: "open",
      decidedAt: "2026-10-28T09:30:00Z",
    });
    expect(
      await loadGate({
        session: async () => customer(),
        eligibility: async () => ({ status: "ready", eligibility: { eligible: false, reason: "REVOKED" } }),
      }),
    ).toEqual({ kind: "locked", reason: "REVOKED" });
  });

  it("is unknown for a customer when the API cannot say", async () => {
    expect(await loadGate({ session: async () => customer(), eligibility: async () => ({ status: "error" }) })).toEqual({ kind: "unknown" });
  });

  it("is unknown, and neither locked nor open, when who is logged in cannot be found out", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(
      await loadGate({
        session: async () => {
          throw new Error("API down");
        },
        eligibility: async () => ready,
      }),
    ).toEqual({ kind: "unknown" });
  });

  it("lets Next.js's own errors (a redirect) through", async () => {
    await expect(
      loadGate({
        session: async () => {
          throw new Error("NEXT_REDIRECT /account/login");
        },
        eligibility: async () => ready,
      }),
    ).rejects.toThrow("NEXT_REDIRECT");
  });
});
