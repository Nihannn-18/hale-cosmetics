import { describe, expect, it } from "vitest";

import {
  balanceText,
  canRecordPayment,
  canVoid,
  formatIssuedDay,
  INVOICE_FILTERS,
  INVOICES_PAGE_SIZE,
  invoicesHref,
  invoiceStatusWord,
  invoiceTone,
  MAX_SEARCH,
  parseInvoiceId,
  parseInvoiceSearch,
  parseInvoiceStatus,
  paymentMethodWord,
  paymentTitle,
  pdfHref,
  sourceWord,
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

describe("the words and tones of a status", () => {
  it("are the lifecycle's own words", () => {
    expect(invoiceStatusWord("UNPAID")).toBe("Unpaid");
    expect(invoiceStatusWord("PARTIALLY_PAID")).toBe("Partially paid");
    expect(invoiceStatusWord("PAID")).toBe("Paid");
    expect(invoiceStatusWord("VOID")).toBe("Void");
  });

  it("follow the design's chips: owed is gold, Paid is green, Void is clay", () => {
    expect(invoiceTone("UNPAID")).toBe("pending");
    expect(invoiceTone("PARTIALLY_PAID")).toBe("pending");
    expect(invoiceTone("PAID")).toBe("good");
    expect(invoiceTone("VOID")).toBe("bad");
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

describe("balanceText", () => {
  it("is the amount still owed", () => {
    expect(balanceText({ status: "UNPAID", balance: "13950.00" })).toBe("Rs. 13,950");
    expect(balanceText({ status: "PARTIALLY_PAID", balance: "4700.50" })).toBe("Rs. 4,700.50");
  });

  it("is a dash when nothing is owed, as the design has it", () => {
    expect(balanceText({ status: "PAID", balance: "0.00" })).toBe("—");
    expect(balanceText({ status: "VOID", balance: "0.00" })).toBe("—");
    expect(balanceText({ status: "PAID", balance: "0" })).toBe("—");
  });

  it("is a number all the same when the API's figure is a little odd", () => {
    expect(balanceText({ status: "UNPAID", balance: "0.01" })).toBe("Rs. 0.01");
    expect(balanceText({ status: "UNPAID", balance: "10.00" })).toBe("Rs. 10");
  });
});

describe("formatIssuedDay", () => {
  const now = new Date("2026-11-19T06:00:00Z");

  it("is the day and the month, as the design's list has it", () => {
    expect(formatIssuedDay("2026-11-08", now)).toBe("08 Nov");
    expect(formatIssuedDay("2026-01-31", now)).toBe("31 Jan");
  });

  it("also says the year when it is not this year's, so an old invoice is not mistaken for a new one", () => {
    expect(formatIssuedDay("2025-11-08", now)).toBe("08 Nov 2025");
    expect(formatIssuedDay("2027-01-02", now)).toBe("02 Jan 2027");
  });

  it("goes by the year in Colombo, which is ahead of UTC", () => {
    expect(formatIssuedDay("2027-01-01", new Date("2026-12-31T20:00:00Z"))).toBe("01 Jan");
    expect(formatIssuedDay("2026-12-31", new Date("2026-12-31T20:00:00Z"))).toBe("31 Dec 2026");
  });

  it("is a dash for a date that is not one", () => {
    expect(formatIssuedDay("2026-13-01", now)).toBe("—");
    expect(formatIssuedDay("", now)).toBe("—");
  });
});

describe("paymentMethodWord and paymentTitle", () => {
  it("name the two ways of paying", () => {
    expect(paymentMethodWord("CASH")).toBe("Cash");
    expect(paymentMethodWord("BANK_TRANSFER")).toBe("Bank transfer");
  });

  it("add the bank's reference when there is one", () => {
    expect(paymentTitle({ method: "CASH", amount: "1.00", paidOn: "2026-11-08" })).toBe("Cash");
    expect(paymentTitle({ method: "BANK_TRANSFER", amount: "1.00", paidOn: "2026-11-08", reference: "TXN-889123" })).toBe("Bank transfer · TXN-889123");
    expect(paymentTitle({ method: "BANK_TRANSFER", amount: "1.00", paidOn: "2026-11-08" })).toBe("Bank transfer");
  });
});

describe("sourceWord", () => {
  it("says which kind of thing the invoice came from, with its reference", () => {
    expect(sourceWord({ type: "ORDER", id: 55, refNo: "ORD-000055" })).toBe("Order ORD-000055");
    expect(sourceWord({ type: "APPOINTMENT", id: 17, refNo: "BKG-2411-0062" })).toBe("Booking BKG-2411-0062");
  });
});

describe("pdfHref", () => {
  it("is the API's PDF of the invoice, which the browser shows in its own viewer", () => {
    expect(pdfHref(8)).toBe("http://localhost:8080/api/v1/admin/invoices/8/pdf");
  });
});
