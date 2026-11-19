import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminInvoiceDetail } from "@/components/admin-invoice-detail";
import { anInvoice } from "@/lib/invoice-fixtures";
import type { Invoice } from "@/lib/invoices";

const detail = (overrides: Partial<Invoice> = {}, actions = <span>ACTIONS</span>) =>
  renderToStaticMarkup(<AdminInvoiceDetail invoice={anInvoice(overrides)} actions={actions} />);

// The Invoice detail screen of the dashboard design: who and when, the status and the buttons, a note, then Totals and Payment
// history side by side. Every figure is the API's own (rule R7): the page adds nothing up.
describe("AdminInvoiceDetail heading", () => {
  it("has a way back to the list", () => {
    expect(detail()).toMatch(/<a [^>]*href="\/admin\/invoices"[^>]*>← Invoices</);
  });

  it("shows the number, the customer and when and from what it was issued", () => {
    const html = detail();

    expect(html).toMatch(/<div class="font-mono[^"]*">HC-0008<\/div>/);
    expect(html).toMatch(/<h2 [^>]*font-display[^>]*>Nethmi Perera<\/h2>/);
    expect(html).toContain("Issued 08 Nov 2026 · Order ORD-000055");
  });

  it("says Booking for an appointment", () => {
    expect(detail({ source: { type: "APPOINTMENT", id: 17, refNo: "BKG-2411-0062" } })).toContain("Issued 08 Nov 2026 · Booking BKG-2411-0062");
  });

  it("shows the status as the pill with a dot, and the buttons it is given", () => {
    const html = detail();

    expect(html).toContain(">Partially paid<");
    expect(html).toContain("h-[30px]");
    expect(html).toContain("ACTIONS");
  });

  it("carries the design's note that the document and its payments are separate", () => {
    expect(detail()).toContain("The document and its payment status are separate. Voiding the document does not delete recorded payments.");
  });

  it("gives the customer's phone and email, which the design leaves out but the owner needs to collect a payment", () => {
    const html = detail();

    expect(html).toContain(">Phone<");
    expect(html).toContain("0771234567");
    expect(html).toContain(">Email<");
    expect(html).toContain("nethmi@example.com");
  });

  it("leaves the email out when the customer has none", () => {
    const html = detail({ customer: { id: 31, fullName: "Nethmi Perera", phone: "94771234567" } });

    expect(html).not.toContain(">Email<");
  });
});

describe("AdminInvoiceDetail lines", () => {
  it("shows every line as the invoice holds it, the delivery fee's too", () => {
    const html = detail();

    expect(html).toContain(">Alpha Arbutin Serum<");
    expect(html).toContain(">Pimple Care Cream<");
    expect(html).toContain(">Delivery<");
    expect(html).toContain(">Rs. 2,000<");
    expect(html).toContain(">Rs. 4,000<");
    expect(html).toContain(">Rs. 450<");
  });

  it("has headings for a screen reader to read the columns by, which are not drawn", () => {
    const html = detail();

    expect(html).toContain('<thead class="sr-only">');
    for (const heading of ["Description", "Quantity", "Unit price", "Line total"]) expect(html).toContain(`>${heading}<`);
  });

  it("puts each figure in its own column: the description, the quantity, the unit price and the line total", () => {
    const rows = [...detail().matchAll(/<tr [^>]*><td [^>]*>([^<]*)<\/td><td [^>]*>([^<]*)<\/td><td [^>]*>([^<]*)<\/td><td [^>]*>([^<]*)<\/td><\/tr>/g)].map((match) => match.slice(1, 5));

    expect(rows).toEqual([
      ["Alpha Arbutin Serum", "2", "Rs. 2,000", "Rs. 4,000"],
      ["Pimple Care Cream", "1", "Rs. 3,000", "Rs. 3,000"],
      ["Delivery", "1", "Rs. 450", "Rs. 450"],
    ]);
  });
});

describe("AdminInvoiceDetail totals", () => {
  it("shows the API's subtotal, discount, total, what was paid and what is owed", () => {
    const html = detail();

    expect(html).toContain(">Totals<");
    expect(html).toMatch(/Subtotal<\/span><span[^>]*>Rs\. 7,450</);
    expect(html).toMatch(/Discount<\/span><span[^>]*>− Rs\. 750</);
    expect(html).toMatch(/Total<\/span><span[^>]*>Rs\. 6,700</);
    expect(html).toMatch(/Paid<\/span><span[^>]*>Rs\. 2,000</);
    expect(html).toMatch(/Balance due<\/span><span[^>]*>Rs\. 4,700</);
  });

  it("leaves the discount out when there is none", () => {
    const html = detail({ discount: "0.00", subtotal: "7450.00", total: "7450.00" });

    expect(html).not.toContain("Discount");
  });

  it("draws Paid in green and Balance due in clay, as the design does", () => {
    const html = detail();

    expect(html).toMatch(/<span class="[^"]*text-forest-700[^"]*">Rs\. 2,000<\/span>/);
    expect(html).toMatch(/<span class="[^"]*text-clay-700[^"]*">Rs\. 4,700<\/span>/);
  });

  it("shows Rs. 0 owed on a paid invoice, in the quiet colour", () => {
    const html = detail({ status: "PAID", paid: "6700.00", balance: "0.00", payments: [{ method: "CASH", amount: "6700.00", paidOn: "2026-11-08" }] });

    expect(html).toMatch(/Balance due<\/span><span[^>]*>Rs\. 0</);
    expect(html).not.toMatch(/<span class="[^"]*text-clay-700[^"]*">Rs\. 0</);
  });

  it("says a void invoice is not collectable, as the invoice itself does", () => {
    const html = detail({ status: "VOID", balance: "0.00", voidedReason: "Wrong order" });

    expect(html).toMatch(/Balance due<\/span><span[^>]*>Not collectable — voided</);
  });

  it("has no Delivery row: the fee is a line of the invoice, and the page adds nothing up", () => {
    expect(detail().match(/>Delivery</g)).toHaveLength(1);
  });
});

describe("AdminInvoiceDetail payment history", () => {
  it("shows each payment: how it was paid, its amount and its date", () => {
    const html = detail({
      payments: [
        { method: "CASH", amount: "2000.00", paidOn: "2026-11-08" },
        { method: "BANK_TRANSFER", amount: "1500.50", paidOn: "2026-11-10", reference: "TXN-889123" },
      ],
    });

    expect(html).toContain(">Payment history<");
    expect(html).toContain(">Rs. 2,000<");
    expect(html).toContain(">Cash<");
    expect(html).toContain(">08 Nov 2026<");
    expect(html).toContain(">Rs. 1,500.50<");
    expect(html).toContain(">Bank transfer · TXN-889123<");
    expect(html).toContain(">10 Nov 2026<");
  });

  it("keeps the order the API sent: oldest first", () => {
    const html = detail({
      payments: [
        { method: "CASH", amount: "1.00", paidOn: "2026-11-05" },
        { method: "BANK_TRANSFER", amount: "2.00", paidOn: "2026-11-10" },
      ],
    });

    expect(html.indexOf("05 Nov 2026")).toBeLessThan(html.indexOf("10 Nov 2026"));
  });

  it("says so when nothing has been paid", () => {
    expect(detail({ status: "UNPAID", paid: "0.00", balance: "6700.00", payments: [] })).toContain("No payments have been recorded yet.");
    expect(detail()).not.toContain("No payments have been recorded yet.");
  });
});

describe("AdminInvoiceDetail void invoices", () => {
  it("says it was voided, and why, in the words the owner typed", () => {
    const html = detail({ status: "VOID", balance: "0.00", voidedReason: "Issued against the wrong order" });

    expect(html).toContain("This invoice was voided");
    expect(html).toContain("Issued against the wrong order");
  });

  it("shows no such box on a live invoice", () => {
    expect(detail()).not.toContain("This invoice was voided");
  });

  it("keeps the recorded payments on view", () => {
    const html = detail({ status: "VOID", balance: "0.00", voidedReason: "Wrong order" });

    expect(html).toContain(">Rs. 2,000<");
    expect(html).toContain(">Cash<");
  });

  it("escapes the reason and the customer's name", () => {
    const html = detail({ status: "VOID", balance: "0.00", voidedReason: "<img src=x onerror=alert(1)>", customer: { id: 1, fullName: "<b>Bold</b>", phone: "94771234567" } });

    expect(html).not.toContain("<img");
    expect(html).not.toContain("<b>Bold");
    expect(html).toContain("&lt;img");
  });
});
