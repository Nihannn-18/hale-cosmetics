import { describe, expect, it } from "vitest";

import {
  canRecordPayment,
  canVoid,
  formatIssuedDate,
  INVOICE_FILTERS,
  INVOICES_PAGE_SIZE,
  invoicesHref,
  invoiceStatusWord,
  isNoMoney,
  MAX_SEARCH,
  paidText,
  parseInvoiceId,
  parseInvoiceSearch,
  parseInvoiceStatus,
  paymentMethodWord,
  pdfHref,
  type InvoiceStatus,
} from "@/lib/invoices";

const STATUSES: InvoiceStatus[] = ["UNPAID", "PARTIALLY_PAID", "PAID", "VOID"];

describe("INVOICE_FILTERS", () => {
  it("is All and the four statuses, in the design's order", () => {
    expect(INVOICE_FILTERS.map((filter) => filter.label)).toEqual(["All", "Unpaid", "Partially paid", "Paid", "Void"]);
    expect(INVOICE_FILTERS.map((filter) => filter.status)).toEqual([undefined, "UNPAID", "PARTIALLY_PAID", "PAID", "VOID"]);
  });

  it("is pages of 20", () => {
    expect(INVOICES_PAGE_SIZE).toBe(20);
  });
});

describe("parseInvoiceStatus", () => {
  it("reads each of the four words exactly", () => {
    for (const status of STATUSES) expect(parseInvoiceStatus(status)).toBe(status);
  });

  it("is no filter for anything else, whatever its case or shape", () => {
    for (const value of [undefined, "", "unpaid", "Unpaid", "PAID ", "PARTIAL", "CANCELLED", "UNPAID,PAID"]) {
      expect(parseInvoiceStatus(value), String(value)).toBeUndefined();
    }
  });

  it("takes the first when the address repeats it", () => {
    expect(parseInvoiceStatus(["PAID", "VOID"])).toBe("PAID");
    expect(parseInvoiceStatus(["nonsense", "VOID"])).toBeUndefined();
    expect(parseInvoiceStatus([])).toBeUndefined();
  });
});

describe("parseInvoiceSearch", () => {
  it("is what was typed, trimmed", () => {
    expect(parseInvoiceSearch("  HC-0007 ")).toBe("HC-0007");
    expect(parseInvoiceSearch("Nethmi Perera")).toBe("Nethmi Perera");
  });

  it("is nothing when there is nothing to search for", () => {
    for (const value of [undefined, "", "   ", "\t\n", []]) expect(parseInvoiceSearch(value), String(value)).toBeUndefined();
  });

  it("takes the first when the address repeats it", () => {
    expect(parseInvoiceSearch(["a", "b"])).toBe("a");
    expect(parseInvoiceSearch(["  ", "b"])).toBeUndefined();
  });

  it("stops at 100 characters, so an address cannot send the API a page of text", () => {
    expect(MAX_SEARCH).toBe(100);
    expect(parseInvoiceSearch("x".repeat(100))).toBe("x".repeat(100));
    expect(parseInvoiceSearch("x".repeat(250))).toBe("x".repeat(100));
  });
});

describe("invoicesHref", () => {
  it("is the plain list with nothing chosen", () => {
    expect(invoicesHref({})).toBe("/admin/invoices");
  });

  it("carries the status, the search and the page, and leaves the first page unwritten", () => {
    expect(invoicesHref({ status: "UNPAID" })).toBe("/admin/invoices?status=UNPAID");
    expect(invoicesHref({ q: "HC-0007" })).toBe("/admin/invoices?q=HC-0007");
    expect(invoicesHref({ page: 1 })).toBe("/admin/invoices");
    expect(invoicesHref({ page: 3 })).toBe("/admin/invoices?page=3");
    expect(invoicesHref({ status: "PAID", q: "Nethmi", page: 2 })).toBe("/admin/invoices?status=PAID&q=Nethmi&page=2");
  });

  it("writes what was typed so that it reads back the same", () => {
    expect(invoicesHref({ q: "a b&c=d%e" })).toBe("/admin/invoices?q=a+b%26c%3Dd%25e");
    expect(new URLSearchParams(invoicesHref({ q: "a b&c=d%e" }).split("?")[1]).get("q")).toBe("a b&c=d%e");
  });

  it("leaves out an empty search", () => {
    expect(invoicesHref({ q: "" })).toBe("/admin/invoices");
  });
});

describe("parseInvoiceId", () => {
  it("reads a plain number", () => {
    expect(parseInvoiceId("8")).toBe(8);
    expect(parseInvoiceId("123456789012345")).toBe(123456789012345);
  });

  it.each(["0", "08", "-1", "+1", "1.5", "1e3", "", " 8", "8 ", "abc", "1234567890123456", "８"])("is not an invoice: %j", (text) => {
    expect(parseInvoiceId(text)).toBeNull();
  });
});

describe("the words of a status", () => {
  it("are the lifecycle's own words", () => {
    expect(invoiceStatusWord("UNPAID")).toBe("Unpaid");
    expect(invoiceStatusWord("PARTIALLY_PAID")).toBe("Partially paid");
    expect(invoiceStatusWord("PAID")).toBe("Paid");
    expect(invoiceStatusWord("VOID")).toBe("Void");
  });
});

// The buttons only offer what could work. The API decides (and answers 409 otherwise), so these are not the rules, only what
// is not worth offering.
describe("what the buttons offer", () => {
  it("lets a payment be recorded while something is owed", () => {
    expect(canRecordPayment("UNPAID")).toBe(true);
    expect(canRecordPayment("PARTIALLY_PAID")).toBe(true);
    expect(canRecordPayment("PAID")).toBe(false);
    expect(canRecordPayment("VOID")).toBe(false);
  });

  it("lets any live invoice be voided, Paid too, and a void one no more", () => {
    expect(canVoid("UNPAID")).toBe(true);
    expect(canVoid("PARTIALLY_PAID")).toBe(true);
    expect(canVoid("PAID")).toBe(true);
    expect(canVoid("VOID")).toBe(false);
  });
});

describe("isNoMoney", () => {
  it("is true for an amount of nothing as the API writes it, however many zeros", () => {
    for (const amount of ["0", "0.0", "0.00", "00.00", "0.000"]) expect(isNoMoney(amount), amount).toBe(true);
  });

  it("is false for any amount that is something, even a cent, and for text that is not an amount", () => {
    for (const amount of ["0.01", "10.00", "100", "1.00", "", "-0.00", "0.00 ", " 0", "abc"]) expect(isNoMoney(amount), amount).toBe(false);
  });
});

describe("paidText", () => {
  it("is what has been received", () => {
    expect(paidText({ paid: "6000.00" })).toBe("Rs. 6,000");
    expect(paidText({ paid: "1650.50" })).toBe("Rs. 1,650.50");
    expect(paidText({ paid: "0.01" })).toBe("Rs. 0.01");
  });

  it("is a dash when nothing has been received, as the board has it", () => {
    expect(paidText({ paid: "0.00" })).toBe("—");
    expect(paidText({ paid: "0" })).toBe("—");
  });
});

describe("formatIssuedDate", () => {
  it("is the whole day, as the board writes it", () => {
    expect(formatIssuedDate("2026-11-09")).toBe("09 Nov 2026");
    expect(formatIssuedDate("2025-01-31")).toBe("31 Jan 2025");
  });

  it("is a dash for a date that is not one", () => {
    expect(formatIssuedDate("2026-13-01")).toBe("—");
    expect(formatIssuedDate("")).toBe("—");
  });
});

describe("paymentMethodWord", () => {
  it("names the two ways of paying", () => {
    expect(paymentMethodWord("CASH")).toBe("Cash");
    expect(paymentMethodWord("BANK_TRANSFER")).toBe("Bank transfer");
  });
});

describe("pdfHref", () => {
  it("is the API's PDF of the invoice, which the browser shows in its own viewer", () => {
    expect(pdfHref(8)).toBe("http://localhost:8080/api/v1/admin/invoices/8/pdf");
  });
});
