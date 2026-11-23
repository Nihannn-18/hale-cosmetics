import { describe, expect, it, vi } from "vitest";

import type { PostResult } from "@/lib/browser-api";
import { actionLabel, CANCEL_DIALOG, doneMessage, moveOrder, ORDER_NOTE, whatsAppLink } from "@/lib/order-actions";

// The owner's buttons are built from what the API says an order may do next (nextStatuses), so the rules live in one
// place, the API. This only words them.
describe("actionLabel", () => {
  it("names each move as the button says it", () => {
    expect(actionLabel("CONFIRMED")).toBe("Confirm order");
    expect(actionLabel("READY")).toBe("Mark ready");
    expect(actionLabel("DISPATCHED")).toBe("Mark dispatched");
    expect(actionLabel("COMPLETED")).toBe("Mark as completed");
    expect(actionLabel("CANCELLED")).toBe("Cancel this order");
  });

  it("has a word for Placed too, though no move leads there", () => {
    expect(actionLabel("PLACED")).toBe("Placed");
  });
});

describe("doneMessage", () => {
  it("says what happened, in the same words as the button", () => {
    expect(doneMessage("CONFIRMED")).toBe("Order confirmed");
    expect(doneMessage("READY")).toBe("Order marked ready");
    expect(doneMessage("DISPATCHED")).toBe("Order marked dispatched");
    expect(doneMessage("COMPLETED")).toBe("Order marked completed");
    expect(doneMessage("CANCELLED")).toBe("Order cancelled");
  });
});

type Send = (method: "PATCH", path: string, body: unknown) => Promise<PostResult<unknown>>;

describe("moveOrder", () => {
  it("sends a PATCH to the order's status with the new status", async () => {
    const send = vi.fn<Send>(async () => ({ ok: true, status: 200, data: {} }));

    const result = await moveOrder(7, "CONFIRMED", send);

    expect(send).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledWith("PATCH", "/admin/orders/7/status", { status: "CONFIRMED" });
    expect(result).toEqual({ ok: true, status: "CONFIRMED" });
  });

  it("gives back the API's own words when it refuses the move (409)", async () => {
    const send = vi.fn<Send>(async () => ({
      ok: false,
      status: 409,
      error: { code: "INVALID_STATUS_TRANSITION", message: "The order is already Confirmed.", fieldErrors: [] },
    }));

    expect(await moveOrder(7, "CONFIRMED", send)).toEqual({
      ok: false,
      message: "The order is already Confirmed.",
      sessionEnded: false,
    });
  });

  it("says the login has ended, and flags it, for a 401 or a 403", async () => {
    for (const status of [401, 403]) {
      const send = vi.fn<Send>(async () => ({
        ok: false,
        status,
        error: { code: "UNAUTHENTICATED", message: "x", fieldErrors: [] },
      }));

      expect(await moveOrder(7, "READY", send), String(status)).toEqual({
        ok: false,
        message: "Your login has ended. Sign in again.",
        sessionEnded: true,
      });
    }
  });

  it("says it could not be reached, in the client's own words, when the network fails", async () => {
    const send = vi.fn<Send>(async () => ({
      ok: false,
      status: 0,
      error: { code: "NETWORK_ERROR", message: "We could not reach the server. Check your connection and try again.", fieldErrors: [] },
    }));

    expect(await moveOrder(7, "READY", send)).toEqual({
      ok: false,
      message: "We could not reach the server. Check your connection and try again.",
      sessionEnded: false,
    });
  });

  it("uses the browser's own request when none is handed in, with the CSRF token a write needs", async () => {
    const fetchMock = vi.fn(async (...request: [string, RequestInit?]) => {
      expect(request).toHaveLength(2);
      return Response.json({ code: "NOT_FOUND", message: "No such order.", fieldErrors: [] }, { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("document", { cookie: "XSRF-TOKEN=the-token" });
    try {
      const result = await moveOrder(7, "READY");

      expect(result).toEqual({ ok: false, message: "No such order.", sessionEnded: false });
      expect(fetchMock).toHaveBeenCalledOnce();
      expect(fetchMock.mock.calls[0][0]).toContain("/api/v1/admin/orders/7/status");
      expect(fetchMock.mock.calls[0][1]?.method).toBe("PATCH");
      expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)["X-XSRF-TOKEN"]).toBe("the-token");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

// "Message on WhatsApp" (A18): the API sends no messages in v1, so the owner reaches the customer through a pre-filled chat
// built here from the phone as the API stores it (94771234567, the form wa.me wants).
describe("whatsAppLink", () => {
  it("opens a chat with the customer, with the greeting and the reference filled in", () => {
    const link = whatsAppLink("94771234567", "Nimali Perera", "ORD-000123");

    expect(link).not.toBeNull();
    const url = new URL(link as string);
    expect(url.origin + url.pathname).toBe("https://wa.me/94771234567");
    expect(url.searchParams.get("text")).toBe("Hello Nimali, this is HALE Cosmetics about your order ORD-000123.");
  });

  it("says what the chat is about when it is not an order, such as a booking request", () => {
    const text = (subject: string) => new URL(whatsAppLink("94771234567", "Nimali Perera", "BKG-000045", subject) as string).searchParams.get("text");

    expect(text("booking request")).toBe("Hello Nimali, this is HALE Cosmetics about your booking request BKG-000045.");
    expect(text("appointment")).toBe("Hello Nimali, this is HALE Cosmetics about your appointment BKG-000045.");
  });

  it("still says order when no subject is given, so the orders' chats do not change", () => {
    const text = new URL(whatsAppLink("94771234567", "Nimali Perera", "ORD-000123") as string).searchParams.get("text");

    expect(text).toBe("Hello Nimali, this is HALE Cosmetics about your order ORD-000123.");
  });

  it("only says hello when there is no reference, as on a customer's own page", () => {
    const text = (name: string) => new URL(whatsAppLink("94771234567", name) as string).searchParams.get("text");

    expect(text("Nimali Perera")).toBe("Hello Nimali, this is HALE Cosmetics.");
    expect(text("")).toBe("Hello, this is HALE Cosmetics.");
    expect(text("Nimali Perera")).not.toContain("about");
  });

  it("is no link for a phone that is not in the form wa.me wants, with or without a reference", () => {
    expect(whatsAppLink("0771234567", "Nimali")).toBeNull();
    expect(whatsAppLink("0771234567", "Nimali", "ORD-000123")).toBeNull();
  });

  it("greets by the first word of the name, and by nothing odd for a one word or odd name", () => {
    const text = (name: string) => new URL(whatsAppLink("94771234567", name, "ORD-000123") as string).searchParams.get("text");

    expect(text("Nimali")).toBe("Hello Nimali, this is HALE Cosmetics about your order ORD-000123.");
    expect(text("  Nimali   Perera  ")).toBe("Hello Nimali, this is HALE Cosmetics about your order ORD-000123.");
    expect(text("")).toBe("Hello, this is HALE Cosmetics about your order ORD-000123.");
  });

  it("encodes the message so a name cannot break out of the address", () => {
    const link = whatsAppLink("94771234567", "A&B=C #1", "ORD-000123") as string;

    expect(link).not.toContain(" ");
    expect(new URL(link).searchParams.get("text")).toContain("Hello A&B=C");
    expect(new URL(link).searchParams.getAll("text")).toHaveLength(1);
    expect([...new URL(link).searchParams.keys()]).toEqual(["text"]);
  });

  it("has no link for a phone that is not in the stored form", () => {
    for (const bad of ["0771234567", "771234567", "+94771234567", "9477123456", "947712345678", "", "94 77 123 4567"]) {
      expect(whatsAppLink(bad, "Nimali", "ORD-000123"), bad).toBeNull();
    }
  });
});

describe("CANCEL_DIALOG and ORDER_NOTE", () => {
  it("are the board's words for cancelling an order, adapted to v1", () => {
    expect(CANCEL_DIALOG).toMatchObject({ title: "Cancel this order", confirmLabel: "Cancel the order", keepLabel: "Leave it", warn: "Cancelling cannot be undone." });
  });

  it("never says the customer is told, that stock goes back or that an invoice is voided: v1 sends no message, keeps no finished-goods stock and voids nothing on its own", () => {
    for (const text of [CANCEL_DIALOG.body, CANCEL_DIALOG.warn, ORDER_NOTE]) expect(text).not.toMatch(/is told|tells the customer|stock goes back|voided/i);
    expect(CANCEL_DIALOG.body).toContain("Message on WhatsApp");
    expect(ORDER_NOTE).toContain("Message on WhatsApp");
  });
});
