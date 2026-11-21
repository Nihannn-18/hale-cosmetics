import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminCustomerDetail } from "@/components/admin-customer-detail";
import { aCustomer } from "@/lib/customer-fixtures";
import type { Customer } from "@/lib/customers";

const detail = (overrides: Partial<Customer> = {}) => renderToStaticMarkup(<AdminCustomerDetail customer={aCustomer(overrides)} />);

// The customer screen of the dashboard design: the name, a line of contact details, the eligibility chip, then Orders and Bookings
// side by side. Every figure is the API's own (rule R7). What the design leaves open (the links, the empty states, a capped
// history) is filled in below.
describe("AdminCustomerDetail heading", () => {
  it("has a way back to the list", () => {
    expect(detail()).toMatch(/<a [^>]*href="\/admin\/customers"[^>]*>← Customers</);
  });

  it("shows the name in the display face", () => {
    expect(detail()).toMatch(/<h2 [^>]*font-display[^>]*>Nethmi Perera<\/h2>/);
  });

  it("shows the phone, the email and the address on one line, as the design does", () => {
    expect(detail()).toContain("0771234567 · nethmi@example.com · 42/3 Test Avenue, Nugegoda");
  });

  it("leaves out an email or an address the customer did not give", () => {
    expect(detail({ address: undefined })).toContain("0771234567 · nethmi@example.com<");
    expect(detail({ email: undefined, address: undefined })).toContain(">0771234567<");
    expect(detail({ email: undefined })).toContain("0771234567 · 42/3 Test Avenue, Nugegoda");
  });
});

describe("AdminCustomerDetail eligibility", () => {
  it("shows the design's line for an eligible customer, in green", () => {
    const html = detail();

    expect(html).toMatch(/text-forest-700[^>]*>Eligible — consultation 28 Oct 2026, suitable</);
    expect(html, "the longer line of the customer screen, not the list's small chip").toContain("min-h-[30px]");
  });

  it("says a customer who needs a consultation does, in gold", () => {
    const html = detail({ eligibility: { customerId: 31, eligible: false, reason: "NO_CONSULTATION" } });

    expect(html).toMatch(/text-champagne-900[^>]*>Consultation needed — none recorded yet</);
  });

  it("says a customer found not suitable is, in clay", () => {
    const html = detail({
      eligibility: {
        customerId: 31,
        eligible: false,
        reason: "NOT_SUITABLE",
        decidingRecord: { id: 5, appointmentId: 12, customerId: 31, outcome: "NOT_SUITABLE", revoked: false, createdAt: "2026-10-28T09:00:00Z" },
      },
    });

    expect(html).toMatch(/text-clay-700[^>]*>Not suitable — consultation 28 Oct 2026</);
  });
});

describe("AdminCustomerDetail orders", () => {
  it("has the design's heading and a row for each order: reference, date and total", () => {
    const html = detail();

    expect(html).toContain(">Orders<");
    expect(html).toContain(">ORD-000055<");
    expect(html).toContain(">08 Nov 2026<");
    expect(html).toContain(">Rs. 13,950<");
    expect(html).toContain(">ORD-000041<");
    expect(html).toContain(">19 Oct 2026<");
    expect(html).toContain(">Rs. 2,500<");
  });

  it("shows the reference in the monospace face, as the design does", () => {
    expect(detail()).toMatch(/<div class="font-mono[^"]*">ORD-000055<\/div>/);
  });

  it("opens the order from its row", () => {
    const html = detail();

    expect(html).toMatch(/<a [^>]*href="\/admin\/orders\/55"[^>]*>/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/orders\/41"[^>]*>/);
    expect(html.match(/href="\/admin\/orders\/\d+"/g)).toHaveLength(3);
  });

  it("keeps the order the API sent: newest first", () => {
    const html = detail();

    expect(html.indexOf("ORD-000055")).toBeLessThan(html.indexOf("ORD-000041"));
    expect(html.indexOf("ORD-000041")).toBeLessThan(html.indexOf("ORD-000030"));
  });

  it("says so when there are none", () => {
    expect(detail({ orders: [], orderCount: 0 })).toContain("No orders yet.");
    expect(detail()).not.toContain("No orders yet.");
  });

  it("says that only the newest are shown when there are more", () => {
    const html = detail({ orderCount: 55 });

    expect(html).toContain("Showing the newest 3 of 55 orders.");
  });

  it("says nothing of the sort when all are shown", () => {
    expect(detail()).not.toContain("Showing the newest");
  });
});

describe("AdminCustomerDetail bookings", () => {
  it("has the design's heading and a row for each booking: name, day and status", () => {
    const html = detail();

    expect(html).toContain(">Bookings<");
    expect(html).toContain(">Hydra Facial<");
    expect(html).toContain(">14 Nov<");
    expect(html).toContain(">Requested<");
    expect(html).toContain(">Consultation<");
    expect(html).toContain(">28 Oct<");
    expect(html).toContain(">Completed<");
    expect(html).toContain(">Facials<");
    expect(html).toContain(">02 Oct<");
    expect(html).toContain(">Cancelled<");
  });

  it("draws each status in the design's colour: Requested gold, Completed green, Cancelled clay", () => {
    const html = detail();

    expect(html).toMatch(/text-champagne-900[^>]*>Requested</);
    expect(html).toMatch(/text-forest-700[^>]*>Completed</);
    expect(html).toMatch(/text-clay-700[^>]*>Cancelled</);
  });

  it("opens the appointment from its row", () => {
    const html = detail();

    expect(html).toMatch(/<a [^>]*href="\/admin\/appointments\/17"[^>]*>/);
    expect(html.match(/href="\/admin\/appointments\/\d+"/g)).toHaveLength(3);
  });

  it("says so when there are none", () => {
    expect(detail({ appointments: [], bookingCount: 0 })).toContain("No bookings yet.");
    expect(detail()).not.toContain("No bookings yet.");
  });

  it("says that only the newest are shown when there are more", () => {
    expect(detail({ bookingCount: 52 })).toContain("Showing the newest 3 of 52 bookings.");
  });
});

describe("AdminCustomerDetail escaping", () => {
  it("prints a name and an address as text, never as markup", () => {
    const html = detail({ fullName: "<b>Bold</b>", address: "<script>alert(1)</script>" });

    expect(html).not.toContain("<b>Bold");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt;");
  });
});
