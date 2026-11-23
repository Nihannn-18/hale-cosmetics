import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminSearchResults, SearchPrompt } from "@/components/admin-search-results";
import { aCustomerRow } from "@/lib/customer-fixtures";
import { anInvoiceRow } from "@/lib/invoice-fixtures";
import { anAdminOrderRow } from "@/lib/order-fixtures";

const render = (props: Partial<Parameters<typeof AdminSearchResults>[0]> = {}) =>
  renderToStaticMarkup(<AdminSearchResults q="Nethmi" orders={{ rows: [anAdminOrderRow()], morePages: false }} invoices={{ rows: [anInvoiceRow()], morePages: false }} customers={{ rows: [aCustomerRow()], morePages: false }} {...props} />);

describe("SearchPrompt", () => {
  it("says what can be typed and offers the box", () => {
    const out = renderToStaticMarkup(<SearchPrompt />);

    expect(out).toContain("Find an order, an invoice or a customer");
    expect(out).toContain("ORD-000012 or HC-0007");
    expect(out).toMatch(/<form role="search"/);
    expect(out).toContain('placeholder="Reference, name, phone or email"');
  });

  it("shows its own box only where the top bar has none (below 900 px of the page)", () => {
    const out = renderToStaticMarkup(<SearchPrompt />);

    expect(out).toMatch(/<div class="mt-5 @min-\[900px\]\/page:hidden"><form role="search"/);
  });
});

describe("AdminSearchResults", () => {
  it("shows its own box only where the top bar has none, so a screen reader never meets two boxes of one name", () => {
    expect(render()).toMatch(/<div class="max-w-\[560px\] @min-\[900px\]\/page:hidden"><form role="search"/);
  });

  it("shows what was typed, in the box and in the heading, and a card each for orders, invoices and customers", () => {
    const out = render();

    expect(out).toContain('value="Nethmi"');
    expect(out).toContain("Results for “Nethmi”");
    for (const title of ["Orders", "Invoices", "Customers"]) expect(out).toContain(`>${title}</h2>`);
  });

  it("lists an order, an invoice and a customer as links to their own pages, with who and what and the status", () => {
    const out = render();
    const order = anAdminOrderRow();
    const invoice = anInvoiceRow();
    const customer = aCustomerRow();

    expect(out).toContain(`href="/admin/orders/${order.id}"`);
    expect(out).toContain(order.orderNo);
    expect(out).toContain(`href="/admin/invoices/${invoice.id}"`);
    expect(out).toContain(invoice.invoiceNo);
    expect(out).toContain(`href="/admin/customers/${customer.id}"`);
    expect(out).toContain(customer.fullName);
    expect(out).toMatch(/Rs\. [\d,]+/);
  });

  it("shows five of a kind and says how many there were, with a way to all of them", () => {
    const rows = [1, 2, 3, 4, 5, 6, 7].map((id) => ({ ...anAdminOrderRow(), id, orderNo: `ORD-00000${id}` }));
    const out = render({ orders: { rows, morePages: false } });

    expect(out.match(/href="\/admin\/orders\/\d"/g)).toHaveLength(5);
    expect(out).toContain("7 found, showing 5");
    expect(out).toContain("See all orders");
    expect(out).toContain('href="/admin/orders?q=Nethmi"');
  });

  it("says that there may be more when the first page of a list was full and more pages follow", () => {
    const out = render({ orders: { rows: [anAdminOrderRow()], morePages: true } });

    expect(out).toContain("1+ found");
    expect(out).toContain("See all orders");
  });

  it("has no see-all link under a kind whose results are all shown", () => {
    expect(render()).not.toContain("See all");
  });

  it("says that nothing matches, and what to try, when nothing was found anywhere", () => {
    const out = render({ orders: { rows: [], morePages: false }, invoices: { rows: [], morePages: false }, customers: { rows: [], morePages: false } });

    expect(out).toContain("Nothing matches “Nethmi”");
    expect(out).toContain("last digits of a phone number");
    expect(out).toContain("None found");
  });

  it("says in its own card that a kind could not be searched and still shows the others", () => {
    const out = render({ invoices: null });

    expect(out).toContain("We could not search the invoices.");
    expect(out).toContain(anAdminOrderRow().orderNo);
    expect(out).not.toContain("Nothing matches");
  });

  it("does not say that nothing matches when only one kind was empty", () => {
    const out = render({ orders: { rows: [], morePages: false }, invoices: { rows: [], morePages: false } });

    expect(out).not.toContain("Nothing matches");
    expect(out).toContain(aCustomerRow().fullName);
  });

  it("does not say that nothing matches when the kinds that could be read were empty but one could not be read", () => {
    const out = render({ orders: { rows: [], morePages: false }, invoices: null, customers: { rows: [], morePages: false } });

    expect(out).not.toContain("Nothing matches");
    expect(out).toContain("We could not search the invoices.");
  });

  it("shows a customer's email beside the phone, and leaves it out for a customer who gave none", () => {
    const customer = aCustomerRow();

    expect(render()).toContain(customer.email!);
    expect(render({ customers: { rows: [{ ...customer, email: undefined }], morePages: false } })).not.toContain("@example.com");
  });

  it("makes every result 44 px high on a touch screen and uses only the dashboard's look", () => {
    const out = render();

    expect(out.match(/pointer-coarse:min-h-11/g)!.length).toBeGreaterThanOrEqual(3);
    for (const old of ["espresso", "champagne", "ivory", "sand-", "uppercase"]) expect(out).not.toContain(old);
  });
});
