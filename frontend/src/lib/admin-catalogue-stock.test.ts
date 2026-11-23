import { describe, expect, it, vi } from "vitest";

import { setProductStock, stockDone } from "@/lib/admin-catalogue";

describe("stockDone", () => {
  it("says what a change did, in the words of its button", () => {
    expect(stockDone(true)).toBe("Back in stock");
    expect(stockDone(false)).toBe("Marked out of stock");
  });
});

describe("setProductStock", () => {
  it("patches the product with only the stock flag", async () => {
    const send = vi.fn().mockResolvedValue({ ok: true, status: 200, data: {} });

    const result = await setProductStock(7, false, send);

    expect(send).toHaveBeenCalledWith("PATCH", "/admin/products/7", { inStock: false });
    expect(result).toEqual({ ok: true });
  });

  it("says the login has ended for a 401 or a 403, so the page asks the server again", async () => {
    for (const status of [401, 403]) {
      const result = await setProductStock(7, true, vi.fn().mockResolvedValue({ ok: false, status, error: { code: "FORBIDDEN", message: "x", fieldErrors: [] } }));
      expect(result).toEqual({ ok: false, message: "Your login has ended. Sign in again.", sessionEnded: true });
    }
  });

  it("gives the API's words for any other refusal, and ours when there are none", async () => {
    const refused = await setProductStock(7, true, vi.fn().mockResolvedValue({ ok: false, status: 409, error: { code: "CONFLICT", message: "That product changed.", fieldErrors: [] } }));
    const silent = await setProductStock(7, true, vi.fn().mockResolvedValue({ ok: false, status: 500, error: { code: "SERVER_ERROR", message: "", fieldErrors: [] } }));

    expect(refused).toEqual({ ok: false, message: "That product changed.", sessionEnded: false });
    expect(silent).toMatchObject({ ok: false, sessionEnded: false });
    expect((silent as { message: string }).message.length).toBeGreaterThan(0);
  });
});
