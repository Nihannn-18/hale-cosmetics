import { describe, expect, it, vi } from "vitest";

import type { PostResult } from "@/lib/browser-api";
import {
  DONE,
  paymentErrorKey,
  paymentStart,
  PAYMENT_DIALOG,
  plainAmount,
  preparePayment,
  prepareVoid,
  sendPayment,
  sendVoid,
  VOID_DIALOG,
  VOID_WARNING,
  type PaymentForm,
} from "@/lib/invoice-forms";
import { submitForm } from "@/lib/stock-forms";

const TODAY = "2026-11-19";
const form = (overrides: Partial<PaymentForm> = {}): PaymentForm => ({ amount: "7950", method: "BANK_TRANSFER", date: "2026-11-08", reference: "", ...overrides });

describe("the dialogs' words", () => {
  it("are the board's (Admin-v2-Billing)", () => {
    expect(PAYMENT_DIALOG).toEqual({
      title: "Record a payment",
      body: "This is money you have already received. Recording it moves the invoice to Partially paid or Paid. The document itself is unchanged.",
      confirmLabel: "Record it",
    });
    expect(VOID_DIALOG).toEqual({
      title: "Void this invoice",
      body: "Use this for an invoice raised in error, or for an order that was cancelled. Recorded payments stay on the record.",
      confirmLabel: "Void it",
    });
  });

  it("warn that voiding cannot be undone, and what stays", () => {
    expect(VOID_WARNING).toBe(
      "Voiding cannot be undone. The invoice stays in the list with a Void chip so the numbering has no gaps, and no payment can be recorded against it afterwards.",
    );
  });
});

describe("paymentErrorKey", () => {
  it("is the field's own name, except for the date, whose problem is the API's paidOn", () => {
    expect(paymentErrorKey("date")).toBe("paidOn");
    expect(paymentErrorKey("amount")).toBe("amount");
    expect(paymentErrorKey("method")).toBe("method");
    expect(paymentErrorKey("reference")).toBe("reference");
  });
});

describe("DONE", () => {
  it("says what happened in the words of the button", () => {
    expect(DONE.payment).toBe("Payment recorded");
    expect(DONE.void).toBe("Invoice voided");
  });
});

describe("plainAmount", () => {
  it("is the amount as one types it: no cents when there are none, no thousands separator", () => {
    expect(plainAmount("7950.00")).toBe("7950");
    expect(plainAmount("1750.50")).toBe("1750.50");
    expect(plainAmount("0.05")).toBe("0.05");
    expect(plainAmount("1234567.00")).toBe("1234567");
    expect(plainAmount("10.10")).toBe("10.10");
  });

  it("is nothing for a balance of nothing", () => {
    expect(plainAmount("0.00")).toBe("");
  });
});

describe("paymentStart", () => {
  it("starts with the balance, as the design does, paid in cash today", () => {
    expect(paymentStart("7950.00", TODAY)).toEqual({ amount: "7950", method: "CASH", date: TODAY, reference: "" });
  });
});

describe("preparePayment", () => {
  it("sends what was typed, as the API takes it", () => {
    expect(preparePayment(form(), TODAY)).toEqual({ ok: true, body: { method: "BANK_TRANSFER", amount: "7950", paidOn: "2026-11-08" } });
  });

  it("keeps a bank reference, trimmed, and leaves out a blank one", () => {
    expect(preparePayment(form({ reference: "  TXN-889123 " }), TODAY)).toEqual({
      ok: true,
      body: { method: "BANK_TRANSFER", amount: "7950", paidOn: "2026-11-08", reference: "TXN-889123" },
    });
    expect(preparePayment(form({ reference: "   " }), TODAY)).toEqual({ ok: true, body: { method: "BANK_TRANSFER", amount: "7950", paidOn: "2026-11-08" } });
  });

  it("accepts cash too, and a payment dated today", () => {
    expect(preparePayment(form({ method: "CASH", date: TODAY }), TODAY)).toEqual({ ok: true, body: { method: "CASH", amount: "7950", paidOn: TODAY } });
  });

  it("needs an amount", () => {
    expect(preparePayment(form({ amount: "" }), TODAY)).toEqual({ ok: false, errors: { amount: "Enter the amount." } });
    expect(preparePayment(form({ amount: "   " }), TODAY)).toEqual({ ok: false, errors: { amount: "Enter the amount." } });
  });

  it("reads the amount as a plain number with at most two decimals and ten digits", () => {
    expect(preparePayment(form({ amount: "1750.5" }), TODAY)).toMatchObject({ ok: true, body: { amount: "1750.5" } });
    expect(preparePayment(form({ amount: "1750.50" }), TODAY)).toMatchObject({ ok: true, body: { amount: "1750.50" } });
    expect(preparePayment(form({ amount: "9999999999" }), TODAY)).toMatchObject({ ok: true });
    for (const amount of ["abc", "Rs. 500", "-5", "+5", "1e3", "5,000", "1.234.5"]) {
      expect(preparePayment(form({ amount }), TODAY), amount).toEqual({ ok: false, errors: { amount: "Enter a number such as 500 or 12.5." } });
    }
    expect(preparePayment(form({ amount: "1.234" }), TODAY)).toEqual({ ok: false, errors: { amount: "Use at most 2 decimals." } });
    expect(preparePayment(form({ amount: "12345678901" }), TODAY)).toEqual({ ok: false, errors: { amount: "Use at most 10 digits before the point." } });
  });

  it("refuses an amount of nothing", () => {
    for (const amount of ["0", "0.00", "000", "0.0"]) {
      expect(preparePayment(form({ amount }), TODAY), amount).toEqual({ ok: false, errors: { amount: "The amount must be more than nothing." } });
    }
  });

  it("needs a way of paying that the API knows", () => {
    expect(preparePayment(form({ method: "" }), TODAY)).toEqual({ ok: false, errors: { method: "Choose how it was paid." } });
    expect(preparePayment(form({ method: "CARD" as never }), TODAY)).toEqual({ ok: false, errors: { method: "Choose how it was paid." } });
  });

  it("needs a real date that is not in the future", () => {
    expect(preparePayment(form({ date: "" }), TODAY)).toEqual({ ok: false, errors: { paidOn: "Choose the date." } });
    expect(preparePayment(form({ date: "2026-02-30" }), TODAY)).toEqual({ ok: false, errors: { paidOn: "Choose the date." } });
    expect(preparePayment(form({ date: "19/11/2026" }), TODAY)).toEqual({ ok: false, errors: { paidOn: "Choose the date." } });
    expect(preparePayment(form({ date: "2026-11-20" }), TODAY)).toEqual({ ok: false, errors: { paidOn: "A payment cannot be dated in the future." } });
  });

  it("allows a date before the invoice was issued, because a customer may pay first", () => {
    expect(preparePayment(form({ date: "2026-01-02" }), TODAY)).toMatchObject({ ok: true });
  });

  it("limits the reference to 100 characters", () => {
    expect(preparePayment(form({ reference: "x".repeat(100) }), TODAY)).toMatchObject({ ok: true });
    expect(preparePayment(form({ reference: "x".repeat(101) }), TODAY)).toEqual({ ok: false, errors: { reference: "Use 100 characters or fewer." } });
  });

  it("reports every problem at once", () => {
    expect(preparePayment({ amount: "", method: "", date: "", reference: "x".repeat(101) }, TODAY)).toEqual({
      ok: false,
      errors: { amount: "Enter the amount.", method: "Choose how it was paid.", paidOn: "Choose the date.", reference: "Use 100 characters or fewer." },
    });
  });
});

describe("prepareVoid", () => {
  it("sends the reason, trimmed", () => {
    expect(prepareVoid({ reason: "  Issued against the wrong order " })).toEqual({ ok: true, body: { reason: "Issued against the wrong order" } });
  });

  it("needs a reason: the design says so", () => {
    expect(prepareVoid({ reason: "" })).toEqual({ ok: false, errors: { reason: "Say why the invoice is being voided." } });
    expect(prepareVoid({ reason: " \n " })).toEqual({ ok: false, errors: { reason: "Say why the invoice is being voided." } });
  });

  it("limits the reason to 300 characters", () => {
    expect(prepareVoid({ reason: "x".repeat(300) })).toMatchObject({ ok: true });
    expect(prepareVoid({ reason: "x".repeat(301) })).toEqual({ ok: false, errors: { reason: "Use 300 characters or fewer." } });
    expect(prepareVoid({ reason: `${" ".repeat(50)}${"x".repeat(300)}` })).toMatchObject({ ok: true });
  });
});

const ok = (data: unknown = {}): PostResult<unknown> => ({ ok: true, status: 200, data });
const refused = (status: number, code: string, message: string, fieldErrors: { field: string; message: string }[] = []): PostResult<unknown> => ({
  ok: false,
  status,
  error: { code, message, fieldErrors },
});

describe("sendPayment", () => {
  it("posts to the invoice's payments", async () => {
    const send = vi.fn(async () => ok());

    const result = await sendPayment(8, { method: "CASH", amount: "500", paidOn: "2026-11-08" }, send);

    expect(result).toEqual({ ok: true });
    expect(send).toHaveBeenCalledWith("POST", "/admin/invoices/8/payments", { method: "CASH", amount: "500", paidOn: "2026-11-08" });
  });

  it("puts an overpayment by the amount, in the API's words (they say how much is owed)", async () => {
    const message = "The payment is more than the balance: 750.00 is still owed.";

    const result = await sendPayment(8, { method: "CASH", amount: "900", paidOn: "2026-11-08" }, async () => refused(409, "OVERPAYMENT", message));

    expect(result).toEqual({ ok: false, message, sessionEnded: false, fieldErrors: { amount: message } });
  });

  it("puts a field the API refused by that field", async () => {
    const result = await sendPayment(8, { method: "CASH", amount: "900", paidOn: "2026-11-08" }, async () =>
      refused(400, "VALIDATION_FAILED", "Check the form.", [{ field: "paidOn", message: "A payment cannot be dated in the future." }]),
    );

    expect(result).toMatchObject({ ok: false, sessionEnded: false, fieldErrors: { paidOn: "A payment cannot be dated in the future." } });
  });

  it("says a void invoice cannot be paid for the whole form, not for a field", async () => {
    const result = await sendPayment(8, { method: "CASH", amount: "5", paidOn: "2026-11-08" }, async () =>
      refused(409, "INVALID_STATUS_TRANSITION", "A void invoice accepts no payments."),
    );

    expect(result).toEqual({ ok: false, message: "A void invoice accepts no payments.", sessionEnded: false, fieldErrors: {} });
  });

  it("says the login ended when it did", async () => {
    for (const status of [401, 403]) {
      const result = await sendPayment(8, { method: "CASH", amount: "5", paidOn: "2026-11-08" }, async () => refused(status, "UNAUTHORIZED", "No."));
      expect(result, String(status)).toMatchObject({ ok: false, sessionEnded: true });
    }
  });

  it("says so when the server cannot be reached", async () => {
    const result = await sendPayment(8, { method: "CASH", amount: "5", paidOn: "2026-11-08" }, async () => refused(0, "NETWORK_ERROR", "We could not reach the server. Check your connection and try again."));

    expect(result).toMatchObject({ ok: false, sessionEnded: false, message: "We could not reach the server. Check your connection and try again." });
  });
});

describe("sendVoid", () => {
  it("patches the invoice's void", async () => {
    const send = vi.fn(async () => ok());

    const result = await sendVoid(8, { reason: "Wrong order" }, send);

    expect(result).toEqual({ ok: true });
    expect(send).toHaveBeenCalledWith("PATCH", "/admin/invoices/8/void", { reason: "Wrong order" });
  });

  it("puts a refused reason by the reason", async () => {
    const result = await sendVoid(8, { reason: "x" }, async () => refused(400, "VALIDATION_FAILED", "Check the form.", [{ field: "reason", message: "Say why the invoice is being voided." }]));

    expect(result).toMatchObject({ ok: false, fieldErrors: { reason: "Say why the invoice is being voided." } });
  });

  it("says an invoice that is already void for the whole form", async () => {
    const result = await sendVoid(8, { reason: "x" }, async () => refused(409, "INVALID_STATUS_TRANSITION", "That invoice is already void."));

    expect(result).toEqual({ ok: false, message: "That invoice is already void.", sessionEnded: false, fieldErrors: {} });
  });
});

// The same steps as the stock dialogs: a form that is not right is never sent.
describe("submitForm with these forms", () => {
  it("does not send an invalid payment", async () => {
    const send = vi.fn();

    const outcome = await submitForm(preparePayment(form({ amount: "" }), TODAY), send);

    expect(outcome).toEqual({ kind: "invalid", errors: { amount: "Enter the amount." } });
    expect(send).not.toHaveBeenCalled();
  });
});
