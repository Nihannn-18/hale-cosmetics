import { describe, expect, it, vi } from "vitest";

import type { BrowserEnv } from "@/lib/browser-api";
import { requestQuote, type Quote } from "@/lib/quote";

const READY: Quote = {
  fulfilmentType: "DELIVERY",
  items: [
    { productId: 4, productName: "Alpha Arbutin Serum", unitPrice: "2000.00", quantity: 2, lineTotal: "4000.00", available: true },
  ],
  subtotal: "4000.00",
  deliveryFee: "450.00",
  total: "4450.00",
  canOrder: true,
};

// A stand-in browser whose CSRF cookie is already set, so the only call is the quote itself.
function browser(answer: () => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const env: BrowserEnv = {
    fetch: vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({ url, init });
      return answer();
    }),
    cookies: () => "XSRF-TOKEN=token",
    apiBaseUrl: "http://api.test",
  };
  return { env, calls };
}

// The cart and checkout pages never add up a price (rule R7). They send the cart to the API and show what comes back.
describe("requestQuote", () => {
  it("sends the product ids, the quantities and how the order would reach the customer, and nothing else", async () => {
    const { env, calls } = browser(() => Response.json(READY));

    await requestQuote([{ productId: 4, quantity: 2 }], "DELIVERY", env);

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("http://api.test/api/v1/orders/quote");
    expect(calls[0].init.method).toBe("POST");
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      fulfilmentType: "DELIVERY",
      items: [{ productId: 4, quantity: 2 }],
    });
  });

  it("sends the CSRF token and the login cookie along, as every write does", async () => {
    const { env, calls } = browser(() => Response.json(READY));

    await requestQuote([{ productId: 4, quantity: 1 }], "COLLECTION", env);

    expect(calls[0].init.credentials).toBe("include");
    expect((calls[0].init.headers as Record<string, string>)["X-XSRF-TOKEN"]).toBe("token");
  });

  it("hands back the quote exactly as the API worked it out", async () => {
    const { env } = browser(() => Response.json(READY));

    const result = await requestQuote([{ productId: 4, quantity: 2 }], "DELIVERY", env);

    expect(result).toEqual({ status: "ready", quote: READY });
  });

  it("keeps a flagged line and canOrder false, so the page can say which product to remove", async () => {
    const flagged: Quote = {
      ...READY,
      items: [...READY.items, { productId: 9, productName: "Retired Serum", quantity: 1, available: false }],
      canOrder: false,
    };
    const { env } = browser(() => Response.json(flagged));

    const result = await requestQuote([{ productId: 4, quantity: 2 }, { productId: 9, quantity: 1 }], "DELIVERY", env);

    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      expect(result.quote.canOrder).toBe(false);
      expect(result.quote.items[1].available).toBe(false);
      expect(result.quote.items[1].unitPrice).toBeUndefined();
    }
  });

  it("says how long to wait when the API says there were too many requests", async () => {
    const { env } = browser(
      () =>
        new Response(JSON.stringify({ code: "RATE_LIMITED", message: "Too many.", fieldErrors: [] }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "30" },
        }),
    );

    const result = await requestQuote([{ productId: 4, quantity: 1 }], "COLLECTION", env);

    expect(result).toEqual({ status: "error", message: "Too many attempts. Please wait 30 seconds and try again." });
  });

  it("shows the API's own words when it refuses the cart", async () => {
    const { env } = browser(() =>
      Response.json(
        { code: "VALIDATION_FAILED", message: "Some values are not valid.", fieldErrors: [{ field: "items", message: "x" }] },
        { status: 400 },
      ),
    );

    const result = await requestQuote([{ productId: 4, quantity: 1 }], "COLLECTION", env);

    expect(result).toEqual({ status: "error", message: "Some values are not valid." });
  });

  it("says it could not reach the server when the network is down", async () => {
    const env: BrowserEnv = {
      fetch: vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
      cookies: () => "XSRF-TOKEN=token",
      apiBaseUrl: "http://api.test",
    };

    const result = await requestQuote([{ productId: 4, quantity: 1 }], "COLLECTION", env);

    expect(result.status).toBe("error");
    if (result.status === "error") expect(result.message).toContain("could not reach the server");
  });

  it("does not trust an answer that has everything of a quote except whether the cart can be ordered", async () => {
    const { canOrder, ...withoutCanOrder } = READY;
    void canOrder;
    const { env } = browser(() => Response.json(withoutCanOrder));

    const result = await requestQuote([{ productId: 4, quantity: 2 }], "DELIVERY", env);

    expect(result).toEqual({ status: "error", message: "We could not price your cart. Please try again." });
  });

  it("does not trust an answer that is not a quote", async () => {
    const { env } = browser(() => Response.json({ hello: "world" }));

    const result = await requestQuote([{ productId: 4, quantity: 1 }], "COLLECTION", env);

    expect(result).toEqual({ status: "error", message: "We could not price your cart. Please try again." });
  });
});
