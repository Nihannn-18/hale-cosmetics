import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminInvoiceList } from "@/components/admin-invoice-list";
import { anInvoiceRow } from "@/lib/invoice-fixtures";
import type { InvoiceRow, InvoiceStatus } from "@/lib/invoices";

// The rows hold client buttons, which ask the router for a refresh; there is no app router in a string render.
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

const rows: InvoiceRow[] = [
  anInvoiceRow({ id: 8, invoiceNo: "HC-0008", customerName: "Nethmi Perera", issueDate: "2026-11-08", total: "13950.00", paid: "6000.00", balance: "7950.00", status: "PARTIALLY_PAID", source: { type: "ORDER", id: 55, refNo: "ORD-000055" } }),
  anInvoiceRow({ id: 7, invoiceNo: "HC-0007", customerName: "Dinuka Jayawardena", issueDate: "2026-11-08", total: "11250.00", paid: "0.00", balance: "11250.00", status: "UNPAID", source: { type: "APPOINTMENT", id: 17, refNo: "BKG-000017" } }),
  anInvoiceRow({ id: 6, invoiceNo: "HC-0006", customerName: "Shanika Fernando", issueDate: "2026-11-07", total: "4000.00", paid: "4000.00", balance: "0.00", status: "PAID" }),
  anInvoiceRow({ id: 5, invoiceNo: "HC-0005", customerName: "Dinuka Jayawardena", issueDate: "2025-11-02", total: "22500.00", paid: "0.00", balance: "0.00", status: "VOID" }),
];

type Props = Parameters<typeof AdminInvoiceList>[0];
const list = (overrides: Partial<Props> = {}) =>
  renderToStaticMarkup(<AdminInvoiceList invoices={rows} status={undefined} q={undefined} outstanding="19200.00" {...overrides} />);

// The Invoices list of the dashboard (Admin-v2-Billing): the status pills, what is outstanding, a search box, then a table in a card where
// each row opens the invoice. Every figure is the API's own (rule R7).
describe("AdminInvoiceList, the pills", () => {
  it("has All and the four statuses as the one filter pill", () => {
    const html = list();

    for (const label of ["All", "Unpaid", "Partially paid", "Paid", "Void"]) {
      expect(html, label).toMatch(new RegExp(`<a [^>]*class="press inline-flex h-pill[^"]*"[^>]*>${label}</a>`));
    }
  });

  it("marks the chosen status, and only that one, in the ink pill, and All when nothing is chosen", () => {
    expect(list({ status: "PAID" }).match(/aria-current="true"/g)).toHaveLength(1);
    expect(list({ status: "PAID" })).toMatch(/aria-current="true"[^>]*>Paid</);
    expect(list()).toMatch(/aria-current="true"[^>]*>All</);
    expect(list().match(/border-ink bg-ink font-semibold text-paper/g)).toHaveLength(1);
  });

  it("links each pill to its own filter, and keeps the search", () => {
    const html = list({ q: "Nethmi Perera" });

    expect(html).toMatch(/<a [^>]*href="\/admin\/invoices\?q=Nethmi\+Perera"[^>]*>All</);
    for (const [word, status] of [
      ["Unpaid", "UNPAID"],
      ["Partially paid", "PARTIALLY_PAID"],
      ["Paid", "PAID"],
      ["Void", "VOID"],
    ]) {
      expect(html, word).toMatch(new RegExp(`<a [^>]*href="/admin/invoices\\?status=${status}&amp;q=Nethmi\\+Perera"[^>]*>${word}<`));
    }
  });

  it("is a navigation of its own that a screen reader can find, and draws no counts (the API sends a page at a time)", () => {
    const pills = list().match(/<nav aria-label="Filter by status"[\s\S]*?<\/nav>/)?.[0] ?? "";

    expect(pills).toContain("Unpaid");
    expect(pills).not.toContain("opacity-60");
  });
});

describe("AdminInvoiceList, the search", () => {
  it("is a plain form that asks the list again with what was typed, so it works without a script", () => {
    const html = list();
    const opening = html.match(/<form [^>]*>/)?.[0] ?? "";
    const input = html.match(/<input [^>]*type="search"[^>]*>/)?.[0] ?? "";

    expect(opening).toContain('action="/admin/invoices"');
    expect(opening).toContain('method="get"');
    expect(opening).toContain('role="search"');
    expect(input).toContain('name="q"');
    expect(input).toContain('placeholder="Number, customer or reference"');
    expect(input).toContain('aria-label="Search invoices"');
    expect(input).toContain('maxLength="100"');
  });

  it("shows what was searched for, and keeps the chosen status through a search", () => {
    const html = list({ q: "Nethmi", status: "UNPAID" });

    expect(html.match(/<input [^>]*type="search"[^>]*>/)?.[0]).toContain('value="Nethmi"');
    expect(html).toContain('<input type="hidden" name="status" value="UNPAID"/>');
    expect(list()).not.toContain('type="hidden"');
  });
});

describe("AdminInvoiceList, what is outstanding", () => {
  it("says it beside the search, in amber, from the API's figure", () => {
    expect(list()).toMatch(/Outstanding <strong class="[^"]*text-amber[^"]*">Rs\. 19,200<\/strong>/);
    expect(list({ outstanding: "0.00" })).toContain(">Rs. 0<");
    expect(list({ outstanding: "1234567.50" })).toContain(">Rs. 1,234,567.50<");
  });

  it("leaves it out when the summary could not be read, rather than say Rs. 0", () => {
    expect(list({ outstanding: null })).not.toContain("Outstanding");
  });
});

describe("AdminInvoiceList, the table", () => {
  it("has the board's columns in its order, and a hidden one for the way in", () => {
    const html = list();
    const headings = ["Invoice", "For", "Customer", "Raised", "Amount", "Paid", "Status"].map((heading) => html.indexOf(`>${heading}</th>`));

    expect(headings.every((position) => position > -1)).toBe(true);
    expect([...headings].sort((a, b) => a - b)).toEqual(headings);
    expect(html).toContain('<span class="sr-only">Next step</span>');
    expect(html).not.toContain(">Balance<");
  });

  it("sits in a card, in the shared table", () => {
    const html = list();

    expect(html).toContain("overflow-hidden rounded-card border border-line-1 bg-paper");
    expect(html).toContain("<table");
  });

  it("makes the number in the mono face the link to the invoice, stretched over its row, one link for each invoice", () => {
    const html = list();

    for (const row of rows) {
      expect(html, row.invoiceNo).toMatch(new RegExp(`font-ref[^"]*"[^>]*><a [^>]*href="/admin/invoices/${row.id}"[^>]*>${row.invoiceNo}</a>`));
    }
    expect(html.match(/href="\/admin\/invoices\/\d+"/g)).toHaveLength(rows.length);
    expect(html.match(/after:absolute after:inset-0/g)).toHaveLength(rows.length);
    expect(html).toContain('<tr class="border-t border-line-1');
    expect(html).toContain("relative cursor-pointer");
  });

  it("keeps the order the API sent", () => {
    const html = list();

    expect(html.indexOf("HC-0008")).toBeLessThan(html.indexOf("HC-0007"));
    expect(html.indexOf("HC-0007")).toBeLessThan(html.indexOf("HC-0006"));
  });

  it("shows what each is for (the order or the booking), who it is for and when it was raised, in full", () => {
    const html = list();

    expect(html).toMatch(/font-ref[^"]*text-ink-3">ORD-000055</);
    expect(html).toMatch(/font-ref[^"]*text-ink-3">BKG-000017</);
    expect(html).toContain("Nethmi Perera");
    expect(html).toContain(">08 Nov 2026<");
    expect(html).toContain(">07 Nov 2026<");
    expect(html).toContain(">02 Nov 2025<");
  });

  it("shows the invoice's amount at the right, formatted, and never adds anything up (rule R7)", () => {
    const html = list();

    expect(html).toMatch(/text-right font-medium">Rs\. 13,950</);
    for (const amount of ["Rs. 11,250", "Rs. 4,000", "Rs. 22,500"]) expect(html).toContain(amount);
    expect(html).not.toContain("51,700");
  });

  it("shows what has been paid, and a quiet dash where nothing has", () => {
    const html = list();

    expect(html).toMatch(/text-right">Rs\. 6,000</);
    expect(html).toMatch(/text-right">Rs\. 4,000</);
    expect(html.match(/text-right text-ink-off">—</g)).toHaveLength(2);
  });

  it("shows each status as its chip, small, in the lifecycle's words", () => {
    const html = list();

    for (const word of ["Partially paid", "Unpaid", "Paid", "Void"]) {
      expect(html, word).toMatch(new RegExp(`<span class="[^"]*h-6 px-2\\.5 text-\\[12px\\][^"]*">${word}</span>`));
    }
  });

  it("ends each row with a chevron a screen reader skips, hidden when the rows stack", () => {
    const html = list();

    expect(html.match(/<svg class="text-ink-off @max-\[900px\]\/page:hidden"[^>]*aria-hidden="true"/g)).toHaveLength(rows.length);
    expect(html).toContain("@max-[900px]/page:hidden");
  });
});

describe("AdminInvoiceList, when there is nothing to show", () => {
  const none = (overrides: Partial<Props> = {}) => list({ invoices: [], ...overrides });

  it("says there are no invoices yet, and where they come from", () => {
    expect(none()).toContain("No invoices yet");
    expect(none()).toContain("Invoices you make from an order or an appointment appear here.");
    expect(none()).not.toContain("<table");
  });

  it("says there are none of that status", () => {
    const words: [InvoiceStatus, string][] = [
      ["UNPAID", "unpaid"],
      ["PARTIALLY_PAID", "partially paid"],
      ["PAID", "paid"],
      ["VOID", "void"],
    ];
    for (const [status, word] of words) expect(none({ status }), status).toContain(`No ${word} invoices<`);
    expect(none({ status: "PAID" })).toContain("Try another status, or clear the search.");
  });

  it("says nothing matched the search, with the status when there is one", () => {
    expect(none({ q: "Perera" })).toContain("No invoices match “Perera”<");
    expect(none({ q: "Perera", status: "VOID" })).toContain("No void invoices match “Perera”<");
  });

  it("escapes what was searched for", () => {
    const html = none({ q: "<script>alert(1)</script>" });

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("still has the pills and the search, so it can be changed", () => {
    const html = none({ q: "Perera" });

    expect(html).toContain('role="search"');
    expect(html).toContain('aria-label="Filter by status"');
  });
});

// The quick button (decided with the developer on 2026-11-23): Record a payment from the row of an invoice that is owed on.
describe("AdminInvoiceList, the quick button", () => {
  const withStatus = (status: InvoiceRow["status"], id: number) => anInvoiceRow({ id, invoiceNo: `HC-000${id}`, status });
  const render = (invoices: InvoiceRow[]) => renderToStaticMarkup(<AdminInvoiceList invoices={invoices} status={undefined} q={undefined} outstanding={null} />);

  it("is drawn for an unpaid and a part-paid invoice, named with the invoice's number", () => {
    const html = render([withStatus("UNPAID", 1), withStatus("PARTIALLY_PAID", 2)]);

    expect(html).toContain('aria-label="Record a payment, HC-0001"');
    expect(html).toContain('aria-label="Record a payment, HC-0002"');
    expect(html.match(/>Record a payment</g)).toHaveLength(2);
  });

  it("is not drawn for a paid or a void invoice (R4: nothing is owed on them)", () => {
    expect(render([withStatus("PAID", 3), withStatus("VOID", 4)])).not.toContain("Record a payment");
  });

  it("sits over the row's stretched link and shares one notice for the list", () => {
    const html = render([withStatus("UNPAID", 1)]);

    expect(html).toMatch(/<button type="button"[^>]*class="[^"]*relative z-10/);
    expect(html.match(/role="status"/g)).toHaveLength(1);
  });
});
