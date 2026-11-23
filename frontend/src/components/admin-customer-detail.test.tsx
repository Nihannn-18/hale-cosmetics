import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminCustomerDetail } from "@/components/admin-customer-detail";
import { aCustomer } from "@/lib/customer-fixtures";
import type { Customer, CustomerEligibility } from "@/lib/customers";

const detail = (overrides: Partial<Customer> = {}) => renderToStaticMarkup(<AdminCustomerDetail customer={aCustomer(overrides)} />);

const record = (outcome: "SUITABLE" | "NOT_SUITABLE" | "FOLLOW_UP", extra: { notes?: string; revoked?: boolean } = {}) => ({
  id: 5,
  appointmentId: 12,
  customerId: 31,
  outcome,
  revoked: false,
  createdAt: "2026-10-28T09:00:00Z",
  ...extra,
});
const eligibility = (overrides: Partial<CustomerEligibility>): CustomerEligibility => ({ customerId: 31, eligible: false, reason: "NO_CONSULTATION", ...overrides });

// One customer (Admin-v2-Billing, "Customer detail"): the name, how to reach them and Message on WhatsApp; the figures; their orders, their
// appointments and the consultation on record. Every figure is the API's own (rule R7).
describe("AdminCustomerDetail, the heading", () => {
  it("has a way back to the list", () => {
    expect(detail()).toMatch(/<a [^>]*href="\/admin\/customers"[^>]*><svg[^>]*aria-hidden="true"[^>]*><path[^>]*><\/path><\/svg>Customers<\/a>/);
  });

  it("shows the name as the page's heading, in the board's size", () => {
    expect(detail()).toMatch(/<h2 class="[^"]*text-\[26px\][^"]*font-semibold[^"]*">Nethmi Perera<\/h2>/);
  });

  it("shows the phone, the email and since when the record exists, on one line", () => {
    expect(detail()).toContain(">0771234567 · nethmi@example.com · on record since 28 Oct 2026<");
  });

  it("leaves out an email the customer did not give", () => {
    expect(detail({ email: undefined })).toContain(">0771234567 · on record since 28 Oct 2026<");
  });

  it("draws no address: each order carries the address it went to", () => {
    expect(detail()).not.toContain("Test Avenue");
  });
});

describe("AdminCustomerDetail, Message on WhatsApp", () => {
  it("opens a chat that only says hello, in a new tab, as an outlined pill", () => {
    const html = detail();
    const tag = html.match(/<a [^>]*href="https:\/\/wa\.me\/[^"]*"[^>]*>/)?.[0] ?? "";

    expect(tag).toContain('href="https://wa.me/94771234567?text=Hello%20Nethmi%2C%20this%20is%20HALE%20Cosmetics."');
    expect(tag).toContain('target="_blank"');
    expect(tag).toContain('rel="noopener noreferrer"');
    expect(tag).toContain("border border-ink bg-paper");
    expect(tag).toContain("h-action");
    expect(html).toContain("Message on WhatsApp</a>");
  });

  it("is not offered for a phone it cannot build a chat for, because a wrong number would open a chat with a stranger", () => {
    expect(detail({ phone: "0771234567" })).not.toContain("Message on WhatsApp");
  });
});

describe("AdminCustomerDetail, the figures", () => {
  it("shows the orders and the appointments the API counted", () => {
    const html = detail({ orderCount: 12, bookingCount: 3 });

    expect(html).toMatch(/>Orders<\/div><div class="[^"]*text-\[28px\][^"]*">12<\/div>/);
    expect(html).toMatch(/>Appointments<\/div><div class="[^"]*text-\[28px\][^"]*">3<\/div>/);
  });

  it("says how many appointments wait for the owner's Confirm when every one is in hand", () => {
    expect(detail()).toContain(">1 awaiting confirmation<");
  });

  it("says nothing of waiting when only the newest were sent, because the count could be short", () => {
    expect(detail({ bookingCount: 52 })).not.toContain("awaiting confirmation");
  });

  it("draws no Unpaid, Last seen or money tile: the API sends none of them", () => {
    const html = detail();

    for (const word of ["Unpaid", "Last seen", "in all"]) expect(html, word).not.toContain(word);
  });

  it("puts the tiles in a grid that narrows with the page", () => {
    expect(detail()).toContain("grid-cols-4 gap-3.5 @max-[1240px]/page:grid-cols-3 @max-[560px]/page:grid-cols-2");
  });
});

describe("AdminCustomerDetail, Orders", () => {
  it("has the board's columns and a row for each order: the reference in the mono face, the day, the total, the status", () => {
    const html = detail();

    expect(html).toContain(">Orders<");
    for (const heading of ["Reference", "Placed", "Total", "Status"]) expect(html, heading).toContain(`>${heading}</th>`);
    expect(html).toMatch(/font-ref[^"]*"[^>]*><a [^>]*>ORD-000055<\/a>/);
    expect(html).toContain(">08 Nov 2026<");
    expect(html).toContain(">Rs. 13,950<");
    expect(html).toContain(">19 Oct 2026<");
    expect(html).toContain(">Rs. 2,500<");
  });

  it("shows each status as its small chip in the lifecycle's words", () => {
    const html = detail();

    for (const word of ["Completed", "Cancelled", "Placed"]) {
      expect(html, word).toMatch(new RegExp(`<span class="[^"]*h-6 px-2\\.5 text-\\[12px\\][^"]*">${word}</span>`));
    }
  });

  it("opens the order from its row, the reference stretched over it", () => {
    const html = detail();

    for (const id of [55, 41, 30]) expect(html).toMatch(new RegExp(`<a [^>]*href="/admin/orders/${id}"[^>]*>`));
    expect(html.match(/href="\/admin\/orders\/\d+"/g)).toHaveLength(3);
    expect(html).toContain("after:absolute after:inset-0");
  });

  it("keeps the order the API sent: newest first, and adds nothing up", () => {
    const html = detail();

    expect(html.indexOf("ORD-000055")).toBeLessThan(html.indexOf("ORD-000041"));
    expect(html.indexOf("ORD-000041")).toBeLessThan(html.indexOf("ORD-000030"));
    expect(html).not.toContain("20,450");
  });

  it("says so when there are none, in place of a table", () => {
    const html = detail({ orders: [], orderCount: 0 });

    expect(html).toContain("No orders yet.");
    expect(html).not.toContain(">Reference</th>");
    expect(detail()).not.toContain("No orders yet.");
  });

  it("says that only the newest are shown when there are more, and nothing when all are shown", () => {
    expect(detail({ orderCount: 55 })).toContain("Showing the newest 3 of 55 orders.");
    expect(detail()).not.toContain("Showing the newest");
  });
});

describe("AdminCustomerDetail, Appointments", () => {
  it("shows each: the reference, the service with the day and time, and the status chip", () => {
    const html = detail();

    expect(html).toContain(">Appointments<");
    expect(html).toMatch(/font-ref text-\[12px\] text-ink-3[^"]*"[^>]*>BKG-000017</);
    expect(html).toContain("Hydra Facial <span class=\"text-ink-3\">· 14 Nov 2026, 10.30</span>");
    expect(html).toContain("Consultation <span class=\"text-ink-3\">· 28 Oct 2026, 11.00</span>");
    expect(html).toContain("Facials <span class=\"text-ink-3\">· 02 Oct 2026, 10.30</span>");
    for (const word of ["Requested", "Completed", "Cancelled"]) {
      expect(html, word).toMatch(new RegExp(`<span class="[^"]*h-6 px-2\\.5 text-\\[12px\\][^"]*">${word}</span>`));
    }
  });

  it("goes by the confirmed time once there is one", () => {
    expect(detail().indexOf("28 Oct 2026, 11.00")).toBeGreaterThan(-1);
    expect(detail()).not.toContain("28 Oct 2026, 10.30");
  });

  it("opens the appointment from its row, the reference stretched over it", () => {
    const html = detail();

    for (const id of [17, 12, 9]) expect(html).toMatch(new RegExp(`<a [^>]*href="/admin/appointments/${id}"[^>]*>`));
    expect(html.match(/href="\/admin\/appointments\/\d+"/g)).toHaveLength(3);
  });

  it("says so when there are none", () => {
    expect(detail({ appointments: [], bookingCount: 0 })).toContain("No appointments yet.");
    expect(detail()).not.toContain("No appointments yet.");
  });

  it("says that only the newest are shown when there are more", () => {
    expect(detail({ bookingCount: 52 })).toContain("Showing the newest 3 of 52 appointments.");
  });
});

describe("AdminCustomerDetail, Consultation on record", () => {
  it("shows the outcome as a chip, the consultation that decided it and the day, and what it does to the treatment pages", () => {
    const html = detail();

    expect(html).toContain(">Consultation on record<");
    expect(html).toMatch(/<span class="[^"]*h-\[30px\][^"]*bg-green-tint text-green[^"]*">Suitable<\/span>/);
    expect(html).toContain(">BKG-000012 · 28 Oct 2026<");
    expect(html).toContain("The treatment pages are open for this customer, and they can request a treatment.");
  });

  it("shows the owner's note in a grey box, and none when there is none", () => {
    const withNote = detail({ eligibility: eligibility({ eligible: true, reason: null, decidingRecord: record("SUITABLE", { notes: "Sensitive skin.\nPatch test first." }) }) });

    expect(withNote).toMatch(/<div class="[^"]*whitespace-pre-line[^"]*bg-paper-3[^"]*">Sensitive skin\.\nPatch test first\.<\/div>/);
    expect(detail()).not.toContain("bg-paper-3 px-3.5");
  });

  it("says Not suitable, in clay, and that the treatment pages stay closed", () => {
    const html = detail({ eligibility: eligibility({ reason: "NOT_SUITABLE", decidingRecord: record("NOT_SUITABLE") }) });

    expect(html).toMatch(/bg-clay-tint text-clay[^"]*">Not suitable</);
    expect(html).toContain("The treatment pages stay closed for this customer.");
  });

  it("says Follow-up needed, in amber, and that a new consultation is needed", () => {
    const html = detail({ eligibility: eligibility({ reason: "FOLLOW_UP_NEEDED", decidingRecord: record("FOLLOW_UP") }) });

    expect(html).toMatch(/bg-amber-tint text-amber[^"]*">Follow-up needed</);
    expect(html).toContain("A new consultation is needed before the treatment pages open.");
  });

  it("says None on record, in grey, with no consultation line, rather than invent one", () => {
    const html = detail({ eligibility: eligibility({ reason: "NO_CONSULTATION" }) });

    expect(html).toMatch(/bg-paper-3[^"]*">None on record</);
    expect(html).toContain("No outcome has been recorded yet, so the treatment pages stay closed for this customer.");
    expect(html).not.toContain("BKG-000012 ·");
  });

  it("gives the day alone when the consultation is not among the bookings sent", () => {
    const html = detail({ eligibility: eligibility({ eligible: true, reason: null, decidingRecord: { ...record("SUITABLE"), appointmentId: 3 } }) });

    expect(html).toContain(">28 Oct 2026<");
  });
});

describe("AdminCustomerDetail, the layout", () => {
  it("has two columns that become one below 900 px of the page: orders on the left, the rest on the right", () => {
    const html = detail();

    expect(html).toContain("grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]");
    expect(html).toContain("@max-[900px]/page:grid-cols-1");
    expect(html.indexOf(">Orders<")).toBeLessThan(html.indexOf(">Appointments<"));
    expect(html.indexOf(">Appointments<")).toBeLessThan(html.indexOf(">Consultation on record<"));
  });
});

describe("AdminCustomerDetail, escaping", () => {
  it("prints a name and a note as text, never as markup", () => {
    const html = detail({
      fullName: "<b>Bold</b>",
      eligibility: eligibility({ eligible: true, reason: null, decidingRecord: record("SUITABLE", { notes: "<script>alert(1)</script>" }) }),
    });

    expect(html).not.toContain("<b>Bold");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt;");
  });
});
