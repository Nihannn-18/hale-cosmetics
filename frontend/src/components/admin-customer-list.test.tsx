import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminCustomerList } from "@/components/admin-customer-list";
import { aCustomerRow } from "@/lib/customer-fixtures";
import type { CustomerRow } from "@/lib/customers";

const rows: CustomerRow[] = [
  aCustomerRow({ id: 31, fullName: "Nethmi Perera", phone: "94771234567", orderCount: 6, bookingCount: 3, eligibility: { eligible: true } }),
  aCustomerRow({ id: 32, fullName: "Dinuka Jayawardena", phone: "94769876543", orderCount: 4, bookingCount: 2, eligibility: { eligible: false, reason: "NO_CONSULTATION" } }),
  aCustomerRow({ id: 33, fullName: "Shanika Fernando", phone: "94712345678", orderCount: 2, bookingCount: 5, eligibility: { eligible: false, reason: "NOT_SUITABLE" } }),
  aCustomerRow({ id: 34, fullName: "Imali Gunasekara", phone: "0712345", orderCount: 0, bookingCount: 0, eligibility: { eligible: false, reason: "FOLLOW_UP_NEEDED" } }),
];

type Props = Parameters<typeof AdminCustomerList>[0];
const list = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<AdminCustomerList customers={rows} q={undefined} {...overrides} />);

// The Customers screen of the dashboard design: a table of customer, phone, orders, bookings and consultation, each row opening the
// customer. The design has no search; the API has one, so the same box as on the Invoices screen is added. Every figure is the
// API's own (rule R7).
describe("AdminCustomerList search", () => {
  it("is the dashboard's search box, asking the customers again", () => {
    const html = list();

    expect(html).toMatch(/<form [^>]*action="\/admin\/customers"[^>]*method="get"/);
    expect(html).toContain('role="search"');
    expect(html).toContain('placeholder="Search by name, phone or email"');
    expect(html).toContain('aria-label="Search customers"');
  });

  it("shows what was searched for", () => {
    expect(list({ q: "Nethmi" })).toMatch(/<input [^>]*name="q"[^>]*value="Nethmi"/);
  });
});

describe("AdminCustomerList table", () => {
  it("has the design's columns, in its order", () => {
    const html = list();

    const positions = ["Customer", "Phone", "Orders", "Bookings", "Consultation"].map((heading) => html.indexOf(`>${heading}<`));
    expect(positions.every((position) => position > -1)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("has a row for each customer, each a link to that customer", () => {
    const html = list();

    for (const row of rows) expect(html).toMatch(new RegExp(`<a [^>]*href="/admin/customers/${row.id}"[^>]*>`));
    expect(html.match(/href="\/admin\/customers\/\d+"/g)).toHaveLength(rows.length);
  });

  it("keeps the order the API sent: by name", () => {
    const html = list();

    expect(html.indexOf("Nethmi Perera")).toBeLessThan(html.indexOf("Dinuka Jayawardena"));
    expect(html.indexOf("Dinuka Jayawardena")).toBeLessThan(html.indexOf("Shanika Fernando"));
  });

  it("shows the phone the way people dial it", () => {
    const html = list();

    expect(html).toContain("0771234567");
    expect(html).toContain("0769876543");
    expect(html).not.toContain("94771234567");
  });

  it("shows how many orders and how many bookings, as the API counted them", () => {
    const html = list();

    expect(html).toMatch(/>6<\/div><div[^>]*>3<\/div>/);
    expect(html).toMatch(/>4<\/div><div[^>]*>2<\/div>/);
    expect(html).toMatch(/>0<\/div><div[^>]*>0<\/div>/);
  });

  it("shows the Consultation chip: Eligible, Consultation needed, or Not suitable", () => {
    const html = list();

    expect(html).toContain(">Eligible<");
    expect(html.match(/>Consultation needed</g)).toHaveLength(2);
    expect(html).toContain(">Not suitable<");
  });

  it("draws each chip in its colour", () => {
    const html = list();

    expect(html).toMatch(/text-forest-700[^>]*>Eligible</);
    expect(html).toMatch(/text-champagne-900[^>]*>Consultation needed</);
    expect(html).toMatch(/text-clay-700[^>]*>Not suitable</);
  });

  it("drops the Phone column on a narrow screen and shows the phone under the name instead", () => {
    const html = list();

    expect(html).toContain("hidden min-[900px]:block");
    expect(html).toContain("min-[900px]:hidden");
  });

  it("scrolls sideways inside its box rather than breaking the page", () => {
    expect(list()).toContain("overflow-x-auto");
  });
});

describe("AdminCustomerList when there is nothing to show", () => {
  const none = (overrides: Partial<Props> = {}) => list({ customers: [], ...overrides });

  it("says there are no customers yet", () => {
    expect(none()).toContain("There are no customers yet.");
  });

  it("says nothing matched the search", () => {
    expect(none({ q: "Perera" })).toContain("No customers match “Perera”.");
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

describe("AdminCustomerList escaping", () => {
  it("prints a name as text, never as markup", () => {
    const html = list({ customers: [aCustomerRow({ fullName: "<b>Bold</b> & Sons" })] });

    expect(html).not.toContain("<b>Bold");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt; &amp; Sons");
  });
});
