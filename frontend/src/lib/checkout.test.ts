import { describe, expect, it, vi } from "vitest";

import type { BrowserEnv } from "@/lib/browser-api";
import {
  buildOrderRequest,
  checkoutSchema,
  completeCheckout,
  placeOrder,
  type CheckoutEffects,
  type CheckoutValues,
  type PlaceOrderOutcome,
} from "@/lib/checkout";
import { stepsReached } from "@/lib/order-fixtures";
import type { OrderResponse } from "@/lib/orders";

const VALID: CheckoutValues = {
  fullName: "Nimali Perera",
  phone: "077 123 4567",
  email: "nimali@example.lk",
  fulfilmentType: "COLLECTION",
  deliveryAddress: "",
  paymentPreference: "CASH",
  notes: "",
};

function problems(values: Partial<CheckoutValues>, asGuest = true): Record<string, string> {
  const result = checkoutSchema({ asGuest }).safeParse({ ...VALID, ...values });
  if (result.success) return {};
  const found: Record<string, string> = {};
  for (const issue of result.error.issues) found[String(issue.path[0])] ??= issue.message;
  return found;
}

// What the checkout form checks before it sends anything. The API checks everything again and its answer always wins; these
// are the design's own messages, so a mistake is pointed out as the person types.
describe("checkoutSchema for a guest", () => {
  it("accepts a complete collection order", () => {
    expect(problems({})).toEqual({});
  });

  it("asks for a name, and not more than the API allows", () => {
    expect(problems({ fullName: "   " }).fullName).toBe("Enter the name we should ask for.");
    expect(problems({ fullName: "x".repeat(151) }).fullName).toBe("Use 150 characters or fewer.");
    expect(problems({ fullName: "x".repeat(150) }).fullName).toBeUndefined();
  });

  it("wants a Sri Lankan phone number, typed any way", () => {
    for (const typed of ["0771234567", "077 123 4567", "+94 77 123 4567", "94771234567", "077-123-4567"]) {
      expect(problems({ phone: typed }).phone, typed).toBeUndefined();
    }
    for (const typed of ["", "12345", "not a phone", "077 123 456 789"]) {
      expect(problems({ phone: typed }).phone, typed).toBe("Enter a Sri Lankan phone number, for example 077 123 4567.");
    }
  });

  it("wants a full email address, in the design's words", () => {
    expect(problems({ email: "nimali@example.lk" }).email).toBeUndefined();
    for (const typed of ["", "nimali", "nimali@", "@example.lk"]) {
      expect(problems({ email: typed }).email, typed).toBe("Please enter a full email address.");
    }
    expect(problems({ email: `${"a".repeat(250)}@example.lk` }).email).toBe("Use 255 characters or fewer.");
    // The edge itself: 255 characters is allowed and 256 is not ("@example.lk" is 11 characters).
    expect(problems({ email: `${"a".repeat(244)}@example.lk` }).email).toBeUndefined();
    expect(problems({ email: `${"a".repeat(245)}@example.lk` }).email).toBe("Use 255 characters or fewer.");
  });

  it("keeps the note to what the API allows, and does not need one", () => {
    expect(problems({ notes: "" }).notes).toBeUndefined();
    expect(problems({ notes: "x".repeat(1000) }).notes).toBeUndefined();
    expect(problems({ notes: "x".repeat(1001) }).notes).toBe("Use 1000 characters or fewer.");
  });

  it("needs a delivery address for delivery, and none for collection", () => {
    expect(problems({ fulfilmentType: "DELIVERY", deliveryAddress: "" }).deliveryAddress).toBe("Enter the delivery address.");
    expect(problems({ fulfilmentType: "DELIVERY", deliveryAddress: "   " }).deliveryAddress).toBe("Enter the delivery address.");
    expect(problems({ fulfilmentType: "DELIVERY", deliveryAddress: "12 Galle Road, Panadura" }).deliveryAddress).toBeUndefined();
    expect(problems({ fulfilmentType: "COLLECTION", deliveryAddress: "" }).deliveryAddress).toBeUndefined();
  });

  it("keeps the address to what the API allows", () => {
    expect(problems({ fulfilmentType: "DELIVERY", deliveryAddress: "x".repeat(501) }).deliveryAddress).toBe(
      "Use 500 characters or fewer.",
    );
  });

  it("reports every mistake at once, so the form can show them all", () => {
    expect(Object.keys(problems({ fullName: "", phone: "x", email: "x", fulfilmentType: "DELIVERY" })).sort()).toEqual([
      "deliveryAddress",
      "email",
      "fullName",
      "phone",
    ]);
  });
});

describe("checkoutSchema for a logged-in customer", () => {
  it("does not ask for contact details, because the account's own are used", () => {
    expect(problems({ fullName: "", phone: "", email: "" }, false)).toEqual({});
  });

  it("still needs the address for delivery", () => {
    expect(problems({ fullName: "", phone: "", email: "", fulfilmentType: "DELIVERY" }, false)).toEqual({
      deliveryAddress: "Enter the delivery address.",
    });
  });
});

describe("buildOrderRequest", () => {
  const items = [{ productId: 4, quantity: 2 }];

  it("sends a guest's contact details, the choices and the cart, with no price or total of any kind", () => {
    const request = buildOrderRequest(VALID, items, true);

    expect(request).toEqual({
      customer: { fullName: "Nimali Perera", phone: "077 123 4567", email: "nimali@example.lk" },
      fulfilmentType: "COLLECTION",
      paymentPreference: "CASH",
      items,
    });
    expect(JSON.stringify(request)).not.toMatch(/price|total|fee/i);
  });

  it("trims what was typed", () => {
    const request = buildOrderRequest({ ...VALID, fullName: "  Nimali  ", email: " a@b.lk " }, items, true);

    expect(request.customer).toEqual({ fullName: "Nimali", phone: "077 123 4567", email: "a@b.lk" });
  });

  it("sends the address only for delivery", () => {
    const delivery = buildOrderRequest(
      { ...VALID, fulfilmentType: "DELIVERY", deliveryAddress: " 12 Galle Road " },
      items,
      true,
    );
    const collection = buildOrderRequest({ ...VALID, fulfilmentType: "COLLECTION", deliveryAddress: "left over" }, items, true);

    expect(delivery.deliveryAddress).toBe("12 Galle Road");
    expect("deliveryAddress" in collection).toBe(false);
  });

  it("sends no contact details for a logged-in customer, because the API uses their account", () => {
    const request = buildOrderRequest(VALID, items, false);

    expect("customer" in request).toBe(false);
  });

  it("sends the note for the order when there is one, trimmed, and nothing when there is not (the API takes up to 1000 characters)", () => {
    const withNote = buildOrderRequest({ ...VALID, notes: "  Please call before delivery  " }, items, true);
    const without = buildOrderRequest({ ...VALID, notes: "   " }, items, true);

    expect(withNote.notes).toBe("Please call before delivery");
    expect("notes" in without).toBe(false);
  });

  it("passes the payment choice on", () => {
    expect(buildOrderRequest({ ...VALID, paymentPreference: "BANK_TRANSFER" }, items, true).paymentPreference).toBe(
      "BANK_TRANSFER",
    );
  });
});

const PLACED: OrderResponse = {
  orderNo: "ORD-000123",
  status: "PLACED",
  fulfilmentType: "COLLECTION",
  paymentPreference: "CASH",
  customerPhone: "94771234567",
  items: [{ productName: "Alpha Arbutin Serum", unitPrice: "2000.00", quantity: 2, lineTotal: "4000.00" }],
  subtotal: "4000.00",
  deliveryFee: "0.00",
  total: "4000.00",
  steps: stepsReached({ PLACED: "2026-11-20T04:35:00Z" }),
  createdAt: "2026-11-20T04:35:00Z",
};

function browser(answer: () => Response) {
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

function refusal(status: number, code: string, message: string, fieldErrors: { field: string; message: string }[] = []) {
  return () => Response.json({ code, message, fieldErrors }, { status });
}

describe("placeOrder", () => {
  const request = buildOrderRequest(VALID, [{ productId: 4, quantity: 2 }], true);

  it("posts the order and hands back what the API created", async () => {
    const { env, calls } = browser(() => Response.json(PLACED, { status: 201 }));

    const outcome = await placeOrder(request, env);

    expect(calls[0].url).toBe("http://api.test/api/v1/orders");
    expect(calls[0].init.method).toBe("POST");
    expect(JSON.parse(String(calls[0].init.body))).toEqual(request);
    expect(outcome).toEqual({ status: "placed", order: PLACED });
  });

  it("puts the API's field problems next to the right fields", async () => {
    const { env } = browser(
      refusal(400, "VALIDATION_FAILED", "Some values are not valid.", [
        { field: "customer.fullName", message: "Enter your name." },
        { field: "customer.phone", message: "Enter a Sri Lankan phone number, for example 077 123 4567." },
        { field: "customer.email", message: "Enter a valid email address." },
        { field: "deliveryAddress", message: "Enter the delivery address." },
      ]),
    );

    const outcome = await placeOrder(request, env);

    expect(outcome).toEqual({
      status: "failed",
      fieldErrors: {
        fullName: "Enter your name.",
        phone: "Enter a Sri Lankan phone number, for example 077 123 4567.",
        email: "Enter a valid email address.",
        deliveryAddress: "Enter the delivery address.",
      },
      unavailable: false,
    });
  });

  it("shows a problem with something that is not a field (the cart itself) on the form, so it is never lost", async () => {
    const { env } = browser(
      refusal(400, "VALIDATION_FAILED", "Some values are not valid.", [{ field: "items", message: "Add at least one product." }]),
    );

    const outcome = await placeOrder(request, env);

    expect(outcome).toEqual({ status: "failed", formError: "Some values are not valid.", fieldErrors: {}, unavailable: false });
  });

  it("says which product is not available and flags that the cart needs another look", async () => {
    const { env } = browser(refusal(409, "PRODUCT_UNAVAILABLE", "Alpha Arbutin Serum is not available right now."));

    const outcome = await placeOrder(request, env);

    expect(outcome).toEqual({
      status: "failed",
      formError: "Alpha Arbutin Serum is not available right now.",
      fieldErrors: {},
      unavailable: true,
    });
  });

  it("says how long to wait when too many orders were placed", async () => {
    const { env } = browser(
      () =>
        new Response(JSON.stringify({ code: "RATE_LIMITED", message: "Too many.", fieldErrors: [] }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "120" },
        }),
    );

    const outcome = await placeOrder(request, env);

    expect(outcome).toEqual({
      status: "failed",
      formError: "Too many attempts. Please wait 2 minutes and try again.",
      fieldErrors: {},
      unavailable: false,
    });
  });

  it("says it could not reach the server when the network is down, and keeps the order unplaced", async () => {
    const env: BrowserEnv = {
      fetch: vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
      cookies: () => "XSRF-TOKEN=token",
      apiBaseUrl: "http://api.test",
    };

    const outcome = await placeOrder(request, env);

    expect(outcome.status).toBe("failed");
    if (outcome.status === "failed") expect(outcome.formError).toContain("could not reach the server");
  });

  it("does not call an answer that is not an order a success", async () => {
    const { env } = browser(() => Response.json({ hello: "world" }, { status: 201 }));

    const outcome = await placeOrder(request, env);

    expect(outcome.status).toBe("failed");
  });
});

describe("completeCheckout", () => {
  const items = [{ productId: 4, quantity: 2 }];

  // A stand-in for everything that touches the world, recording the order things happen in.
  function effects(outcome: PlaceOrderOutcome) {
    const log: string[] = [];
    const requests: unknown[] = [];
    const stand: CheckoutEffects = {
      place: async (request) => {
        log.push("place");
        requests.push(request);
        return outcome;
      },
      saveOrder: (order) => void log.push(`save ${order.orderNo}`),
      onPlaced: () => void log.push("placed"),
      clearCart: () => void log.push("clear"),
      goToConfirmation: () => void log.push("go"),
    };
    return { stand, log, requests };
  }

  it("sends the order the form describes", async () => {
    const { stand, requests } = effects({ status: "placed", order: PLACED });

    await completeCheckout(VALID, items, true, stand);

    expect(requests).toEqual([buildOrderRequest(VALID, items, true)]);
  });

  it("when the order is placed: keeps it for the confirmation, then lets the page hold still, then clears the cart, then goes", async () => {
    const { stand, log } = effects({ status: "placed", order: PLACED });

    const failure = await completeCheckout(VALID, items, true, stand);

    expect(failure).toBeNull();
    expect(log).toEqual(["place", "save ORD-000123", "placed", "clear", "go"]);
  });

  it("when the order is refused: touches nothing, so the cart and the form are still there to fix, and hands back why", async () => {
    const refused: PlaceOrderOutcome = {
      status: "failed",
      formError: "SPF Cream is not available right now.",
      fieldErrors: {},
      unavailable: true,
    };
    const { stand, log } = effects(refused);

    const failure = await completeCheckout(VALID, items, true, stand);

    expect(log).toEqual(["place"]);
    expect(failure).toEqual(refused);
  });

  it("sends a logged-in customer's order with no contact details", async () => {
    const { stand, requests } = effects({ status: "placed", order: PLACED });

    await completeCheckout(VALID, items, false, stand);

    expect("customer" in (requests[0] as object)).toBe(false);
  });
});
