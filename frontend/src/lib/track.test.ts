import { describe, expect, it, vi } from "vitest";

import type { BrowserEnv } from "@/lib/browser-api";
import { anOrder } from "@/lib/order-fixtures";
import { PHONE_MESSAGE } from "@/lib/phone";
import { checkTrackFields, lookupOrder, referenceFromAddress, submitTrack, type LookupResult } from "@/lib/track";

function browser(answer: () => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const env: BrowserEnv = {
    fetch: vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({ url, init });
      return answer();
    }),
    cookies: () => "",
    apiBaseUrl: "http://api.test",
  };
  return { env, calls };
}

const NOT_FOUND = { code: "NOT_FOUND", message: "No order matches that reference and phone number.", fieldErrors: [] };

// The Track page asks GET /orders/{refNo}?phone= . It needs the reference AND the phone, and every miss is the same 404.
describe("lookupOrder", () => {
  it("asks for the order by reference with the phone in the query", async () => {
    const { env, calls } = browser(() => Response.json(anOrder()));

    await lookupOrder("ORD-000123", "0771234567", env);

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("http://api.test/api/v1/orders/ORD-000123?phone=0771234567");
    expect(calls[0].init.method).toBe("GET");
  });

  it("trims what was typed and encodes the reference so it cannot change the path", async () => {
    const { env, calls } = browser(() => Response.json(anOrder()));

    await lookupOrder("  ORD 1/2?x  ", "  +94 77 123 4567  ", env);

    expect(calls[0].url).toBe("http://api.test/api/v1/orders/ORD%201%2F2%3Fx?phone=%2B94+77+123+4567");
  });

  it("gives back the order when it is found", async () => {
    const order = anOrder({ status: "CONFIRMED" });
    const { env } = browser(() => Response.json(order));

    expect(await lookupOrder("ORD-000123", "0771234567", env)).toEqual({ status: "found", order });
  });

  it("says not found for the API's 404, whatever its words", async () => {
    const { env } = browser(() => Response.json(NOT_FOUND, { status: 404 }));
    const { env: other } = browser(() => new Response("gone", { status: 404 }));

    expect(await lookupOrder("ORD-000999", "0771234567", env)).toEqual({ status: "notfound" });
    expect(await lookupOrder("ORD-000999", "0771234567", other)).toEqual({ status: "notfound" });
  });

  it("is an error, not a found order, when the answer is not an order", async () => {
    const { env } = browser(() => Response.json({ hello: "world" }));

    const result = await lookupOrder("ORD-000123", "0771234567", env);

    expect(result).toEqual({ status: "error", message: "We could not look that order up. Please try again." });
  });

  it("tells the person how long to wait when the API is rate limiting", async () => {
    const limited = { code: "RATE_LIMITED", message: "Too many requests.", fieldErrors: [] };
    const { env } = browser(() => Response.json(limited, { status: 429, headers: { "Retry-After": "30" } }));

    const result = await lookupOrder("ORD-000123", "0771234567", env);

    expect(result).toMatchObject({ status: "error" });
    expect(result.status === "error" && result.message).toContain("Too many attempts");
    expect(result.status === "error" && result.message).toContain("30 seconds");
  });

  it("is an error with the API's words for any other failure", async () => {
    const broken = { code: "INTERNAL_ERROR", message: "Something went wrong on our side.", fieldErrors: [] };
    const { env } = browser(() => Response.json(broken, { status: 500 }));

    expect(await lookupOrder("ORD-000123", "0771234567", env)).toEqual({
      status: "error",
      message: "Something went wrong on our side.",
    });
  });

  it("is an error that says so when the server cannot be reached", async () => {
    const { env } = browser(() => {
      throw new TypeError("Failed to fetch");
    });

    const result = await lookupOrder("ORD-000123", "0771234567", env);

    expect(result).toEqual({
      status: "error",
      message: "We could not reach the server. Check your connection and try again.",
    });
  });
});

// Problems the page can point out before anything is sent. The API has the last word.
describe("checkTrackFields", () => {
  it("has nothing to say about a reference and a phone", () => {
    expect(checkTrackFields("ORD-000123", "0771234567")).toEqual({});
    expect(checkTrackFields("ord-000123", "+94 77 123 4567")).toEqual({});
  });

  it("asks for a reference that is blank", () => {
    expect(checkTrackFields("", "0771234567")).toEqual({ reference: "Enter the reference number from your confirmation." });
    expect(checkTrackFields("   ", "0771234567")).toEqual({ reference: "Enter the reference number from your confirmation." });
  });

  it("asks for a phone that is blank", () => {
    expect(checkTrackFields("ORD-000123", "")).toEqual({ phone: "Enter the phone number you ordered with." });
    expect(checkTrackFields("ORD-000123", "  ")).toEqual({ phone: "Enter the phone number you ordered with." });
  });

  it("points out a phone that cannot be a Sri Lankan number", () => {
    expect(checkTrackFields("ORD-000123", "12345")).toEqual({ phone: PHONE_MESSAGE });
    expect(checkTrackFields("ORD-000123", "call me")).toEqual({ phone: PHONE_MESSAGE });
  });

  it("reports both problems at once", () => {
    expect(checkTrackFields("", "")).toEqual({
      reference: "Enter the reference number from your confirmation.",
      phone: "Enter the phone number you ordered with.",
    });
  });

  it("refuses a reference too long to be one", () => {
    expect(checkTrackFields("A".repeat(40), "0771234567")).toEqual({});
    expect(checkTrackFields("A".repeat(41), "0771234567")).toEqual({
      reference: "That reference number is too long. Copy it from your confirmation.",
    });
  });
});

// What happens when the form is sent: problems the page can point out stop it before any request; otherwise the order is
// looked up with exactly what was typed.
describe("submitTrack", () => {
  const FOUND: LookupResult = { status: "found", order: anOrder() };

  it("points out problems and asks the API nothing", async () => {
    const lookup = vi.fn(async () => FOUND);

    const result = await submitTrack({ reference: "", phone: "12345" }, lookup);

    expect(result).toEqual({
      kind: "invalid",
      errors: { reference: "Enter the reference number from your confirmation.", phone: PHONE_MESSAGE },
    });
    expect(lookup).not.toHaveBeenCalled();
  });

  it("looks the order up with the reference and phone as typed, and gives back the answer", async () => {
    const lookup = vi.fn(async () => FOUND);

    const result = await submitTrack({ reference: " ord-000123 ", phone: "077 123 4567" }, lookup);

    expect(lookup).toHaveBeenCalledOnce();
    expect(lookup).toHaveBeenCalledWith(" ord-000123 ", "077 123 4567");
    expect(result).toEqual({ kind: "searched", result: FOUND });
  });

  it("passes a miss and a failure on unchanged", async () => {
    expect(await submitTrack({ reference: "ORD-000999", phone: "0771234567" }, async () => ({ status: "notfound" }))).toEqual({
      kind: "searched",
      result: { status: "notfound" },
    });
    expect(
      await submitTrack({ reference: "ORD-000999", phone: "0771234567" }, async () => ({ status: "error", message: "Down." })),
    ).toEqual({ kind: "searched", result: { status: "error", message: "Down." } });
  });

  it("uses the real lookup when none is handed in", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ code: "NOT_FOUND", message: "x", fieldErrors: [] }, { status: 404 })),
    );
    try {
      const result = await submitTrack({ reference: "ORD-000999", phone: "0771234567" });

      expect(result).toEqual({ kind: "searched", result: { status: "notfound" } });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

// The confirmation's "Track this order" button opens /track?ref=ORD-000123, so the person only has to type their phone.
// Only the reference travels in the address, never the phone, and only if it looks like a reference.
describe("referenceFromAddress", () => {
  it("is empty when there is nothing in the address", () => {
    expect(referenceFromAddress(undefined)).toBe("");
    expect(referenceFromAddress("")).toBe("");
  });

  it("keeps a reference as it was typed", () => {
    expect(referenceFromAddress("ORD-000123")).toBe("ORD-000123");
    expect(referenceFromAddress("ord-000123")).toBe("ord-000123");
  });

  it("takes the first when the address repeats it", () => {
    expect(referenceFromAddress(["ORD-000123", "ORD-000999"])).toBe("ORD-000123");
  });

  it("puts nothing in the field for something that cannot be a reference", () => {
    for (const bad of ["ORD 1", "a/b", "<script>", "ORD-1?x=1", "A".repeat(41)]) {
      expect(referenceFromAddress(bad), bad).toBe("");
    }
  });
});
