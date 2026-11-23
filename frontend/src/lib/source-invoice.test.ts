import { describe, expect, it, vi } from "vitest";

import type { PostResult } from "@/lib/browser-api";
import { anInvoiceRow } from "@/lib/invoice-fixtures";
import {
  canCreateInvoice,
  CREATE_DIALOG,
  DONE,
  invoiceControl,
  liveInvoiceOf,
  prepareCreate,
  sendCreate,
  type InvoiceSourceRef,
} from "@/lib/source-invoice";

const ORDER: InvoiceSourceRef = { type: "ORDER", id: 55 };
const APPOINTMENT: InvoiceSourceRef = { type: "APPOINTMENT", id: 17 };

describe("the dialog's words", () => {
  it("say what the invoice will be, and the button is the board's", () => {
    expect(CREATE_DIALOG.title).toBe("Create an invoice");
    expect(CREATE_DIALOG.body).toContain("at the prices as they are now, so a later price change never alters it");
    expect(CREATE_DIALOG.body).toContain("It starts unpaid; you record the payment when it arrives.");
    expect(CREATE_DIALOG.confirmLabel).toBe("Create it");
    expect(DONE).toBe("Invoice created");
  });
});

// The API decides (and answers 409 for the rest): an order may be invoiced in any status but Cancelled, an appointment only once it
// is Completed. These keep the button off what could never work.
describe("canCreateInvoice", () => {
  it("offers an order in every status but Cancelled", () => {
    for (const status of ["PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED"] as const) {
      expect(canCreateInvoice({ type: "ORDER", status }), status).toBe(true);
    }
    expect(canCreateInvoice({ type: "ORDER", status: "CANCELLED" })).toBe(false);
  });

  it("offers an appointment only once it is Completed", () => {
    expect(canCreateInvoice({ type: "APPOINTMENT", status: "COMPLETED" })).toBe(true);
    for (const status of ["REQUESTED", "CONFIRMED", "REJECTED", "CANCELLED"] as const) {
      expect(canCreateInvoice({ type: "APPOINTMENT", status }), status).toBe(false);
    }
  });
});

describe("liveInvoiceOf", () => {
  const row = (overrides: Parameters<typeof anInvoiceRow>[0]) => anInvoiceRow(overrides);

  it("finds the invoice made from this order", () => {
    const rows = [row({ id: 1, source: { type: "ORDER", id: 99, refNo: "ORD-000099" } }), row({ id: 2, source: { type: "ORDER", id: 55, refNo: "ORD-000055" } })];

    expect(liveInvoiceOf(rows, ORDER)?.id).toBe(2);
  });

  it("does not mistake an appointment for an order with the same number", () => {
    const rows = [row({ id: 1, source: { type: "APPOINTMENT", id: 55, refNo: "BKG-2411-0055" } })];

    expect(liveInvoiceOf(rows, ORDER)).toBeNull();
    expect(liveInvoiceOf(rows, { type: "APPOINTMENT", id: 55 })?.id).toBe(1);
  });

  it("finds the invoice made from this appointment", () => {
    expect(liveInvoiceOf([row({ id: 3, source: { type: "APPOINTMENT", id: 17, refNo: "BKG-2411-0017" } })], APPOINTMENT)?.id).toBe(3);
  });

  it("ignores a void invoice, which frees the order for a replacement", () => {
    expect(liveInvoiceOf([row({ id: 4, status: "VOID" })], ORDER)).toBeNull();
  });

  it("takes the live one when a void one stands beside it", () => {
    const rows = [row({ id: 5, status: "VOID" }), row({ id: 6, status: "PARTIALLY_PAID" })];

    expect(liveInvoiceOf(rows, ORDER)?.id).toBe(6);
  });

  it("is nothing when there is no invoice", () => {
    expect(liveInvoiceOf([], ORDER)).toBeNull();
  });
});

// What the buttons on the page are given, from what the lookup found.
describe("invoiceControl", () => {
  it("offers to create one when there is none and one could be made", () => {
    expect(invoiceControl({ status: "ready", invoice: null }, true)).toEqual({ invoice: null, canCreate: true });
  });

  it("offers nothing when there is none and none could be made", () => {
    expect(invoiceControl({ status: "ready", invoice: null }, false)).toEqual({ invoice: null, canCreate: false });
  });

  it("gives the invoice that is there, with only what the link needs", () => {
    const row = anInvoiceRow({ id: 8, invoiceNo: "HC-0008", status: "PAID" });

    expect(invoiceControl({ status: "ready", invoice: row }, true)).toEqual({ invoice: { id: 8, invoiceNo: "HC-0008", status: "PAID" }, canCreate: true });
  });

  it("offers nothing when the lookup failed, because a second invoice must not be made for want of knowing", () => {
    expect(invoiceControl({ status: "error" }, true)).toEqual({ invoice: null, canCreate: false });
    expect(invoiceControl({ status: "missing" }, true)).toEqual({ invoice: null, canCreate: false });
  });
});

describe("prepareCreate", () => {
  it("sends an order's id, and no discount when none was typed", () => {
    // Strictly: no `discount` key at all, not even an undefined one.
    expect(prepareCreate({ discount: "" }, ORDER)).toStrictEqual({ ok: true, body: { orderId: 55 } });
    expect(prepareCreate({ discount: "   " }, ORDER)).toStrictEqual({ ok: true, body: { orderId: 55 } });
  });

  it("sends an appointment's id as the appointment's", () => {
    expect(prepareCreate({ discount: "" }, APPOINTMENT)).toEqual({ ok: true, body: { appointmentId: 17 } });
  });

  it("sends a discount as typed", () => {
    expect(prepareCreate({ discount: "750" }, ORDER)).toEqual({ ok: true, body: { orderId: 55, discount: "750" } });
    expect(prepareCreate({ discount: " 750.50 " }, APPOINTMENT)).toEqual({ ok: true, body: { appointmentId: 17, discount: "750.50" } });
    expect(prepareCreate({ discount: "0" }, ORDER)).toEqual({ ok: true, body: { orderId: 55, discount: "0" } });
  });

  it("reads the discount as a plain number with at most two decimals and ten digits, and never negative", () => {
    for (const discount of ["abc", "Rs. 500", "-5", "+5", "1e3", "5,000"]) {
      expect(prepareCreate({ discount }, ORDER), discount).toEqual({ ok: false, errors: { discount: "Enter a number such as 500 or 12.5." } });
    }
    expect(prepareCreate({ discount: "1.234" }, ORDER)).toEqual({ ok: false, errors: { discount: "Use at most 2 decimals." } });
    expect(prepareCreate({ discount: "12345678901" }, ORDER)).toEqual({ ok: false, errors: { discount: "Use at most 10 digits before the point." } });
    expect(prepareCreate({ discount: "9999999999.99" }, ORDER)).toMatchObject({ ok: true });
  });
});

const refused = (status: number, code: string, message: string, fieldErrors: { field: string; message: string }[] = []): PostResult<unknown> => ({
  ok: false,
  status,
  error: { code, message, fieldErrors },
});

describe("sendCreate", () => {
  it("posts to the invoices", async () => {
    const send = vi.fn(async () => ({ ok: true as const, status: 201, data: { id: 9 } }));

    const result = await sendCreate({ orderId: 55, discount: "750" }, send);

    expect(result).toEqual({ ok: true });
    expect(send).toHaveBeenCalledWith("POST", "/admin/invoices", { orderId: 55, discount: "750" });
  });

  it("puts a refused discount by the discount, in the API's words", async () => {
    const result = await sendCreate({ orderId: 55, discount: "99999" }, async () =>
      refused(400, "VALIDATION_FAILED", "Check the form.", [{ field: "discount", message: "The discount must be less than the subtotal." }]),
    );

    expect(result).toMatchObject({ ok: false, sessionEnded: false, fieldErrors: { discount: "The discount must be less than the subtotal." } });
  });

  it("says an invoice that already exists for the whole form, in the API's words, which name it", async () => {
    const message = "That order already has a live invoice: HC-0007.";

    const result = await sendCreate({ orderId: 55 }, async () => refused(409, "INVOICE_EXISTS", message));

    expect(result).toEqual({ ok: false, message, sessionEnded: false, fieldErrors: {} });
  });

  it("says an invoice for nothing, and an order or appointment that cannot be invoiced, for the whole form", async () => {
    for (const [code, message] of [
      ["NOTHING_TO_INVOICE", "There is nothing to invoice: the total would be 0."],
      ["INVALID_STATUS_TRANSITION", "A cancelled order cannot be invoiced."],
    ]) {
      const result = await sendCreate({ orderId: 55 }, async () => refused(409, code, message));
      expect(result, code).toEqual({ ok: false, message, sessionEnded: false, fieldErrors: {} });
    }
  });

  it("says the login ended when it did", async () => {
    for (const status of [401, 403]) {
      expect(await sendCreate({ orderId: 55 }, async () => refused(status, "UNAUTHORIZED", "No.")), String(status)).toMatchObject({ ok: false, sessionEnded: true });
    }
  });
});
