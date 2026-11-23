import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminCustomerList } from "@/components/admin-customer-list";
import { aCustomerRow } from "@/lib/customer-fixtures";
import type { CustomerRow } from "@/lib/customers";

const rows: CustomerRow[] = [
  aCustomerRow({ id: 31, fullName: "Nethmi Perera", email: "nethmi@example.com", phone: "94771234567", orderCount: 6, bookingCount: 3, eligibility: { eligible: true } }),
  aCustomerRow({ id: 32, fullName: "Dinuka Jayawardena", email: "dinuka@example.com", phone: "94769876543", orderCount: 4, bookingCount: 2, eligibility: { eligible: false, reason: "NO_CONSULTATION" } }),
  aCustomerRow({ id: 33, fullName: "Shanika Fernando", email: undefined, phone: "94712345678", orderCount: 2, bookingCount: 5, eligibility: { eligible: false, reason: "NOT_SUITABLE" } }),
  aCustomerRow({ id: 34, fullName: "Imali Gunasekara", phone: "0712345", orderCount: 0, bookingCount: 0, eligibility: { eligible: false, reason: "FOLLOW_UP_NEEDED" } }),
];

type Props = Parameters<typeof AdminCustomerList>[0];
const list = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<AdminCustomerList customers={rows} q={undefined} total={312} {...overrides} />);

// The Customers list of the dashboard (Admin-v2-Billing): how many people there are beside the search box, then a table in a card where each
// row opens the customer. Every figure is the API's own (rule R7).
describe("AdminCustomerList, above the table", () => {
  it("says how many people there are, from the API's total", () => {
    expect(list()).toContain("312 people have ordered or asked for an appointment.");
    expect(list({ total: 1, customers: [rows[0]] })).toContain("1 person has ordered or asked for an appointment.");
  });

  it("says how many match a search", () => {
    expect(list({ q: "Nethmi", total: 2 })).toContain("2 people match “Nethmi”.");
  });

  it("has the board's search box, a plain form that asks the list again, so it works without a script", () => {
    const html = list();
    const opening = html.match(/<form [^>]*>/)?.[0] ?? "";
    const input = html.match(/<input [^>]*type="search"[^>]*>/)?.[0] ?? "";

    expect(opening).toContain('action="/admin/customers"');
    expect(opening).toContain('method="get"');
    expect(opening).toContain('role="search"');
    expect(input).toContain('name="q"');
    expect(input).toContain('placeholder="Name, phone or email"');
    expect(input).toContain('aria-label="Search customers"');
  });

  it("shows what was searched for, and has no hidden field because the list has no other choice to keep", () => {
    const html = list({ q: "Nethmi" });

    expect(html.match(/<input [^>]*type="search"[^>]*>/)?.[0]).toContain('value="Nethmi"');
    expect(html).not.toContain('type="hidden"');
  });
});

describe("AdminCustomerList, the table", () => {
  it("has the board's columns in its order, and a hidden one for the way in", () => {
    const html = list();
    const headings = ["Customer", "Phone", "Orders", "Appointments", "Consultation"].map((heading) => html.indexOf(`>${heading}</th>`));

    expect(headings.every((position) => position > -1)).toBe(true);
    expect([...headings].sort((a, b) => a - b)).toEqual(headings);
    expect(html).toContain('<span class="sr-only">Open</span>');
  });

  it("draws no Last seen column: the list carries no such date", () => {
    expect(list()).not.toContain("Last seen");
  });

  it("sits in a card, in the shared table", () => {
    const html = list();

    expect(html).toContain("overflow-hidden rounded-card border border-line-1 bg-paper");
    expect(html).toContain("<table");
  });

  it("makes the name the link to the customer, stretched over its row, one link for each customer", () => {
    const html = list();

    for (const row of rows) {
      expect(html, row.fullName).toMatch(new RegExp(`<a [^>]*href="/admin/customers/${row.id}"[^>]*>${row.fullName}</a>`));
    }
    expect(html.match(/href="\/admin\/customers\/\d+"/g)).toHaveLength(rows.length);
    expect(html.match(/after:absolute after:inset-0/g)).toHaveLength(rows.length);
    expect(html).toContain("relative cursor-pointer");
  });

  it("keeps the order the API sent: by name", () => {
    const html = list();

    expect(html.indexOf("Nethmi Perera")).toBeLessThan(html.indexOf("Dinuka Jayawardena"));
    expect(html.indexOf("Dinuka Jayawardena")).toBeLessThan(html.indexOf("Shanika Fernando"));
  });

  it("shows the email under the name, small and grey, and nothing where there is none", () => {
    const html = list();

    expect(html).toContain('<div class="text-[12px] text-ink-3">nethmi@example.com</div>');
    expect(html.match(/<div class="text-\[12px\] text-ink-3">/g)).toHaveLength(3);
  });

  it("shows the phone the way people dial it", () => {
    const html = list();

    expect(html).toContain(">0771234567<");
    expect(html).toContain(">0769876543<");
    expect(html).not.toContain("94771234567");
  });

  it("shows how many orders and how many appointments, as the API counted them, at the right", () => {
    const html = list();

    expect(html).toMatch(/text-right">6<\/td><td[^>]*text-right">3<\/td>/);
    expect(html).toMatch(/text-right">4<\/td><td[^>]*text-right">2<\/td>/);
    expect(html).toMatch(/text-right">0<\/td><td[^>]*text-right">0<\/td>/);
  });

  it("shows the consultation as the board's chip, in each outcome's tone, small", () => {
    const html = list();
    const chip = (word: string) => html.match(new RegExp(`<span class="[^"]*">${word}</span>`))?.[0] ?? "";

    expect(chip("Suitable")).toContain("bg-green-tint text-green");
    expect(chip("None on record")).toContain("bg-paper-3");
    expect(chip("Not suitable")).toContain("bg-clay-tint text-clay");
    expect(chip("Follow-up needed")).toContain("bg-amber-tint text-amber");
    for (const word of ["Suitable", "None on record", "Not suitable", "Follow-up needed"]) expect(chip(word), word).toContain("h-6 px-2.5 text-[12px]");
  });

  it("ends each row with a chevron a screen reader skips, hidden when the rows stack", () => {
    const html = list();

    expect(html.match(/<svg class="inline text-ink-off"[^>]*aria-hidden="true"/g)).toHaveLength(rows.length);
    expect(html).toContain("@max-[900px]/page:hidden");
  });
});

describe("AdminCustomerList, when there is nothing to show", () => {
  const none = (overrides: Partial<Props> = {}) => list({ customers: [], total: 0, ...overrides });

  it("says there are no customers yet, and who appears here", () => {
    expect(none()).toContain("No customers yet");
    expect(none()).toContain("People appear here once they have ordered or asked for an appointment.");
    expect(none()).not.toContain("<table");
  });

  it("says nothing matched the search, and what to try", () => {
    expect(none({ q: "Perera" })).toContain("No customers match “Perera”<");
    expect(none({ q: "Perera" })).toContain("Try a name, a phone number or an email address, or clear the search.");
  });

  it("does not count people when there are none to list", () => {
    expect(none()).not.toContain("0 people");
    expect(none({ q: "Perera" })).not.toContain("people match");
  });

  it("escapes what was searched for", () => {
    const html = none({ q: "<script>alert(1)</script>" });

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("still has the search, so it can be changed", () => {
    expect(none({ q: "Perera" })).toContain('role="search"');
  });
});

describe("AdminCustomerList, escaping", () => {
  it("prints a name as text, never as markup", () => {
    const html = list({ customers: [aCustomerRow({ fullName: "<b>Bold</b> & Sons" })] });

    expect(html).not.toContain("<b>Bold");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt; &amp; Sons");
  });
});
