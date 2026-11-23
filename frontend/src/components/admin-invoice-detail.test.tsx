import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminInvoiceDetail } from "@/components/admin-invoice-detail";
import { anInvoice } from "@/lib/invoice-fixtures";
import type { Invoice } from "@/lib/invoices";

const detail = (overrides: Partial<Invoice> = {}, actions = <span>ACTIONS</span>) =>
  renderToStaticMarkup(<AdminInvoiceDetail invoice={anInvoice(overrides)} actions={actions} />);

// One invoice (Admin-v2-Billing, "Invoice detail"): who and when, the status chip; What it covers and Payments received on the left, the
// customer and What you can do on the right. Every figure is the API's own (rule R7): the page adds nothing up.
describe("AdminInvoiceDetail, the heading", () => {
  it("has a way back to the list", () => {
    expect(detail()).toMatch(/<a [^>]*href="\/admin\/invoices"[^>]*><svg[^>]*aria-hidden="true"[^>]*><path[^>]*><\/path><\/svg>Invoices<\/a>/);
  });

  it("shows the number in the mono face, and when it was raised and for what, as the board writes it", () => {
    const html = detail();

    expect(html).toMatch(/<div class="font-ref text-\[26px\][^"]*">HC-0008<\/div>/);
    expect(html).toContain(">Raised 08 Nov 2026 for ORD-000055<");
  });

  it("names the booking when the invoice is for an appointment", () => {
    expect(detail({ source: { type: "APPOINTMENT", id: 17, refNo: "BKG-000017" } })).toContain(">Raised 08 Nov 2026 for BKG-000017<");
  });

  it("shows the status as the chip, in the lifecycle's words, for each status", () => {
    for (const [status, word] of [
      ["UNPAID", "Unpaid"],
      ["PARTIALLY_PAID", "Partially paid"],
      ["PAID", "Paid"],
      ["VOID", "Void"],
    ] as const) {
      expect(detail({ status }), status).toMatch(new RegExp(`<span class="[^"]*h-\\[30px\\] px-3\\.5[^"]*">${word}</span>`));
    }
  });
});

describe("AdminInvoiceDetail, What it covers", () => {
  it("has the board's columns", () => {
    const html = detail();

    for (const heading of ["Line", "Unit", "Qty", "Total"]) expect(html, heading).toContain(`>${heading}</th>`);
    expect(html).toContain(">What it covers<");
  });

  it("shows every line as the invoice holds it, the delivery fee's too, each figure in its own column", () => {
    const html = detail();
    const lines = html.slice(html.indexOf(">What it covers<"), html.indexOf(">Payments received<"));
    const rows = [...lines.matchAll(/<tr [^>]*><td [^>]*>([^<]*)<\/td><td [^>]*>([^<]*)<\/td><td [^>]*>([^<]*)<\/td><td [^>]*>([^<]*)<\/td><\/tr>/g)].map((match) => match.slice(1, 5));

    expect(rows).toEqual([
      ["Alpha Arbutin Serum", "Rs. 2,000", "2", "Rs. 4,000"],
      ["Pimple Care Cream", "Rs. 3,000", "1", "Rs. 3,000"],
      ["Delivery", "Rs. 450", "1", "Rs. 450"],
    ]);
  });

  it("shows what was invoiced and what was received, and what is outstanding, in amber", () => {
    const html = detail();

    expect(html).toMatch(/Invoiced<\/span><span>Rs\. 6,700</);
    expect(html).toMatch(/Received<\/span><span class="text-green">Rs\. 2,000</);
    expect(html).toMatch(/<span>Outstanding<\/span><span class="text-amber">Rs\. 4,700</);
  });

  it("shows a subtotal and a discount row only when there is a discount, which the board lacks and an invoice can have", () => {
    const html = detail();

    expect(html).toMatch(/Subtotal<\/span><span>Rs\. 7,450</);
    expect(html).toMatch(/Discount<\/span><span>− Rs\. 750</);

    const none = detail({ discount: "0.00", subtotal: "7450.00", total: "7450.00" });
    expect(none).not.toContain("Subtotal");
    expect(none).not.toContain("Discount");
  });

  it("has no Delivery row in the totals: the fee is a line of the invoice, and the page adds nothing up", () => {
    expect(detail().match(/>Delivery</g)).toHaveLength(1);
  });

  it("shows a dash in grey where nothing has been received", () => {
    expect(detail({ status: "UNPAID", paid: "0.00", balance: "6700.00", payments: [] })).toMatch(/Received<\/span><span class="text-ink-off">—</);
  });

  it("says Nothing outstanding, in green, on a paid invoice", () => {
    const html = detail({ status: "PAID", paid: "6700.00", balance: "0.00" });

    expect(html).toMatch(/<span>Nothing outstanding<\/span><span class="text-green">Rs\. 0</);
    expect(html).not.toContain(">Outstanding<");
  });

  it("says Nothing outstanding on a void invoice, which owes nothing", () => {
    const html = detail({ status: "VOID", paid: "0.00", balance: "0.00", payments: [] });

    expect(html).toMatch(/<span>Nothing outstanding<\/span><span class="text-green">Rs\. 0</);
  });

  it("shows the API's balance as it is, and never works one out", () => {
    expect(detail({ total: "6700.00", paid: "2000.00", balance: "1.00" })).toMatch(/<span>Outstanding<\/span><span class="text-amber">Rs\. 1</);
  });
});

describe("AdminInvoiceDetail, Payments received", () => {
  it("shows each payment as the board does: the date, how, the reference in the mono face, and the amount", () => {
    const html = detail({
      payments: [
        { method: "CASH", amount: "2000.00", paidOn: "2026-11-08" },
        { method: "BANK_TRANSFER", amount: "1500.50", paidOn: "2026-11-10", reference: "TXN-889123" },
      ],
    });

    expect(html).toContain(">Payments received<");
    for (const heading of ["Date", "How", "Reference", "Amount"]) expect(html, heading).toContain(`>${heading}</th>`);
    expect(html).toContain(">08 Nov 2026<");
    expect(html).toContain(">Cash<");
    expect(html).toContain(">10 Nov 2026<");
    expect(html).toContain(">Bank transfer<");
    expect(html).toMatch(/font-ref text-\[12px\] text-ink-3">TXN-889123</);
    expect(html).toContain(">Rs. 1,500.50<");
  });

  it("shows a dash where a payment has no reference", () => {
    expect(detail({ payments: [{ method: "CASH", amount: "2000.00", paidOn: "2026-11-08" }] })).toMatch(/font-ref text-\[12px\] text-ink-3">—</);
  });

  it("keeps the order the API sent", () => {
    const html = detail({
      payments: [
        { method: "CASH", amount: "1000.00", paidOn: "2026-11-08" },
        { method: "CASH", amount: "1100.00", paidOn: "2026-11-09" },
      ],
    });

    expect(html.indexOf("08 Nov 2026")).toBeLessThan(html.indexOf("09 Nov 2026"));
  });

  it("says nothing has been received, instead of a table with no rows", () => {
    const html = detail({ status: "UNPAID", paid: "0.00", balance: "6700.00", payments: [] });

    expect(html).toContain("Nothing received against this invoice yet.");
    expect(html).not.toContain(">Reference</th>");
  });
});

describe("AdminInvoiceDetail, the right column", () => {
  it("has the customer's card, with the phone as the owner dials it and the email", () => {
    const html = detail();

    expect(html).toContain(">Customer<");
    expect(html).toContain("0771234567");
    expect(html).toContain("nethmi@example.com");
    expect(html).toContain('href="/admin/customers/31"');
  });

  it("offers a WhatsApp chat about the invoice, in a new tab, and none for a phone it cannot build one for", () => {
    const html = detail();

    expect(html).toMatch(/<a [^>]*href="https:\/\/wa\.me\/94771234567\?text=[^"]*HC-0008[^"]*"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
    expect(html).toContain("your%20invoice%20HC-0008");
    expect(detail({ customer: { id: 31, fullName: "Nethmi Perera", phone: "0771234567", email: "n@example.com" } })).not.toContain("wa.me");
  });

  it("has What you can do, holding whatever the page gives it", () => {
    const html = detail();

    expect(html).toContain(">What you can do<");
    expect(html).toContain("ACTIONS");
  });

  it("draws no Bill to: an invoice does not carry an address", () => {
    expect(detail()).not.toContain("Bill to");
  });
});

describe("AdminInvoiceDetail, the layout", () => {
  it("has two columns that become one below 900 px of the page", () => {
    const html = detail();

    expect(html).toContain("grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]");
    expect(html).toContain("@max-[900px]/page:grid-cols-1");
  });
});
