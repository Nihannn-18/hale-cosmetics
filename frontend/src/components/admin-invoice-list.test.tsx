import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminInvoiceList } from "@/components/admin-invoice-list";
import { anInvoiceRow } from "@/lib/invoice-fixtures";
import type { InvoiceRow, InvoiceStatus } from "@/lib/invoices";

const NOW = new Date("2026-11-19T06:00:00Z");

const rows: InvoiceRow[] = [
  anInvoiceRow({ id: 8, invoiceNo: "HC-0008", customerName: "Nethmi Perera", issueDate: "2026-11-08", total: "13950.00", paid: "6000.00", balance: "7950.00", status: "PARTIALLY_PAID" }),
  anInvoiceRow({ id: 7, invoiceNo: "HC-0007", customerName: "Dinuka Jayawardena", issueDate: "2026-11-08", total: "11250.00", paid: "0.00", balance: "11250.00", status: "UNPAID" }),
  anInvoiceRow({ id: 6, invoiceNo: "HC-0006", customerName: "Shanika Fernando", issueDate: "2026-11-07", total: "4000.00", paid: "4000.00", balance: "0.00", status: "PAID" }),
  anInvoiceRow({ id: 5, invoiceNo: "HC-0005", customerName: "Dinuka Jayawardena", issueDate: "2025-11-02", total: "22500.00", paid: "0.00", balance: "0.00", status: "VOID" }),
];

type Props = Parameters<typeof AdminInvoiceList>[0];
const list = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<AdminInvoiceList invoices={rows} status={undefined} q={undefined} now={NOW} {...overrides} />);

// The Invoices screen of the dashboard design: a search, five filter pills, then a table of invoice, customer, issued, total, balance
// and payment status. Each row opens the invoice. Every figure is the API's own (rule R7).
describe("AdminInvoiceList search", () => {
  it("is a form that asks the list again with what was typed, so it needs no script", () => {
    const html = list();

    expect(html).toMatch(/<form [^>]*action="\/admin\/invoices"[^>]*method="get"/);
    expect(html).toMatch(/<input [^>]*type="search"[^>]*name="q"/);
    expect(html).toContain('role="search"');
  });

  it("has the design's words, a label for a screen reader and a limit of 100 characters", () => {
    const html = list();

    expect(html).toContain('placeholder="Search by number, customer or reference"');
    expect(html).toContain('aria-label="Search invoices"');
    expect(html).toContain('maxLength="100"');
  });

  it("has a button to search with, as well as Enter", () => {
    expect(list()).toMatch(/<button [^>]*type="submit"[^>]*aria-label="Search"/);
  });

  it("shows what was searched for", () => {
    expect(list({ q: "Nethmi" })).toMatch(/<input [^>]*name="q"[^>]*value="Nethmi"/);
    expect(list()).not.toMatch(/<input [^>]*name="q"[^>]*value=/);
  });

  it("keeps the chosen status when it searches, and sends none when there is none", () => {
    expect(list({ status: "UNPAID" })).toMatch(/<input [^>]*type="hidden"[^>]*name="status"[^>]*value="UNPAID"/);
    expect(list()).not.toContain('type="hidden"');
  });
});

describe("AdminInvoiceList filters", () => {
  it("has All and the four statuses as links, each to the list filtered by it", () => {
    const html = list();

    expect(html).toMatch(/<a [^>]*href="\/admin\/invoices"[^>]*>All</);
    for (const [word, status] of [
      ["Unpaid", "UNPAID"],
      ["Partially paid", "PARTIALLY_PAID"],
      ["Paid", "PAID"],
      ["Void", "VOID"],
    ]) {
      expect(html, word).toMatch(new RegExp(`<a [^>]*href="/admin/invoices\\?status=${status}"[^>]*>${word}<`));
    }
  });

  it("keeps the search when a filter is chosen", () => {
    const html = list({ q: "Nethmi Perera" });

    expect(html).toMatch(/<a [^>]*href="\/admin\/invoices\?q=Nethmi\+Perera"[^>]*>All</);
    expect(html).toMatch(/<a [^>]*href="\/admin\/invoices\?status=PAID&amp;q=Nethmi\+Perera"[^>]*>Paid</);
  });

  it("marks the chosen one dark, as the design draws it, and only that one", () => {
    const all = list();
    expect(all).toMatch(/<a [^>]*aria-current="page"[^>]*bg-espresso-900[^>]*>All</);
    expect(all.match(/aria-current="page"/g)).toHaveLength(1);

    const paid = list({ status: "PAID" });
    expect(paid).toMatch(/<a [^>]*aria-current="page"[^>]*bg-espresso-900[^>]*>Paid</);
    expect(paid.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it("is a navigation of its own that a screen reader can find", () => {
    expect(list()).toContain('aria-label="Filter by status"');
  });
});

describe("AdminInvoiceList table", () => {
  it("has the design's columns, in its order", () => {
    const html = list();

    const positions = ["Invoice", "Customer", "Issued", "Total", "Balance", "Payment status"].map((heading) => html.indexOf(`>${heading}<`));
    expect(positions.every((position) => position > -1)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("has a row for each invoice, each a link to that invoice", () => {
    const html = list();

    for (const row of rows) {
      expect(html).toMatch(new RegExp(`<a [^>]*href="/admin/invoices/${row.id}"[^>]*>`));
      expect(html).toContain(`>${row.invoiceNo}<`);
    }
    expect(html.match(/href="\/admin\/invoices\/\d+"/g)).toHaveLength(rows.length);
  });

  it("keeps the order the API sent", () => {
    const html = list();

    expect(html.indexOf("HC-0008")).toBeLessThan(html.indexOf("HC-0007"));
    expect(html.indexOf("HC-0007")).toBeLessThan(html.indexOf("HC-0006"));
  });

  it("shows the invoice number in the monospace face, as the design does", () => {
    expect(list()).toMatch(/<div class="font-mono[^"]*">HC-0008<\/div>/);
  });

  it("shows the API's total and balance, and a dash where nothing is owed", () => {
    const html = list();

    expect(html).toContain(">Rs. 13,950<");
    expect(html).toContain(">Rs. 7,950<");
    expect(html).toContain(">Rs. 11,250<");
    expect(html).toContain(">Rs. 4,000<");
    expect(html).toContain(">Rs. 22,500<");
    expect(html.match(/>—</g)).toHaveLength(2);
  });

  it("draws what is owed in clay and the dash quietly", () => {
    const html = list();

    expect(html).toMatch(/<div class="[^"]*text-clay-700[^"]*">Rs\. 7,950<\/div>/);
    expect(html).toMatch(/<div class="[^"]*text-espresso-900\/68[^"]*">—<\/div>/);
  });

  it("writes the date as the design does, with the year only for another year", () => {
    const html = list();

    expect(html).toContain(">08 Nov<");
    expect(html).toContain(">07 Nov<");
    expect(html).toContain(">02 Nov 2025<");
  });

  it("shows each status as the chip", () => {
    const html = list();

    for (const word of ["Partially paid", "Unpaid", "Paid", "Void"]) expect(html).toContain(`>${word}<`);
  });

  it("drops the Issued column on a narrow screen and shows the date under the customer instead", () => {
    const html = list();

    expect(html).toContain("hidden min-[900px]:block");
    expect(html).toContain("min-[900px]:hidden");
  });

  it("scrolls sideways inside its box rather than breaking the page", () => {
    expect(list()).toContain("overflow-x-auto");
  });
});

describe("AdminInvoiceList when there is nothing to show", () => {
  const none = (overrides: Partial<Props> = {}) => list({ invoices: [], ...overrides });

  it("says there are no invoices yet", () => {
    expect(none()).toContain("There are no invoices yet.");
  });

  it("says there are none of that status", () => {
    const words: [InvoiceStatus, string][] = [
      ["UNPAID", "unpaid"],
      ["PARTIALLY_PAID", "partially paid"],
      ["PAID", "paid"],
      ["VOID", "void"],
    ];
    for (const [status, word] of words) expect(none({ status }), status).toContain(`There are no ${word} invoices.`);
  });

  it("says nothing matched the search", () => {
    expect(none({ q: "Perera" })).toContain("No invoices match “Perera”.");
    expect(none({ q: "Perera", status: "VOID" })).toContain("No invoices match “Perera” among void invoices.");
  });

  it("escapes what was searched for", () => {
    const html = none({ q: "<script>alert(1)</script>" });

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("still has the search and the filters, so it can be changed", () => {
    const html = none({ q: "Perera" });

    expect(html).toContain('role="search"');
    expect(html).toContain('aria-label="Filter by status"');
  });
});
