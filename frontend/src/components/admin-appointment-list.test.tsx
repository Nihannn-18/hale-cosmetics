import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminAppointmentList } from "@/components/admin-appointment-list";
import { anAdminAppointmentRow } from "@/lib/admin-appointment-fixtures";
import type { AdminAppointmentRow } from "@/lib/admin-appointments";
import type { AppointmentStatus, AppointmentType } from "@/lib/booking";

const ROWS: AdminAppointmentRow[] = [
  anAdminAppointmentRow({ id: 17, refNo: "BKG-000045", customerName: "Nethmi Perera", customerPhone: "94771234567", serviceName: "Hydra Facial", requestedStart: "2026-11-14T05:30:00Z" }),
  anAdminAppointmentRow({ id: 16, refNo: "BKG-000044", type: "CONSULTATION", customerName: "Dinuka Jayawardena", serviceName: "Consultation", requestedStart: "2026-11-12T04:00:00Z", status: "CONFIRMED", confirmedStart: "2026-11-12T04:00:00Z" }),
  anAdminAppointmentRow({ id: 15, refNo: "BKG-000043", customerName: "Kavindi Rathnayake", requestedStart: "2026-11-05T04:30:00Z", status: "CANCELLED" }),
];

type Filters = { status?: AppointmentStatus; type?: AppointmentType };
const list = (appointments: AdminAppointmentRow[] = ROWS, filters: Filters = {}) =>
  renderToStaticMarkup(<AdminAppointmentList appointments={appointments} status={filters.status} type={filters.type} />);

// The Appointments list of the dashboard (Admin-v2-Core): the status pills (the chosen one dark) and the type pills the spec asks for (A2),
// then a table in a card where each row opens the appointment.
describe("AdminAppointmentList, the pills", () => {
  it("has the board's status pills and the spec's type pills, as the one filter pill", () => {
    const html = list();

    for (const label of ["All", "Requested", "Confirmed", "Completed", "Rejected", "Cancelled", "All type", "Consultation", "Treatment"]) {
      expect(html, label).toMatch(new RegExp(`<a [^>]*class="press inline-flex h-pill[^"]*"[^>]*>${label}</a>`));
    }
    expect(html).not.toContain("Rescheduled");
  });

  it("draws no counts on the pills and no search box: the API sends a page at a time and has no search", () => {
    const html = list();
    const pills = html.match(/<nav aria-label="Filter by status"[\s\S]*?<\/nav>/)?.[0] ?? "";

    expect(pills).toContain("Requested");
    expect(pills).not.toContain("opacity-60");
    expect(html).not.toContain('type="search"');
  });

  it("marks the chosen status and the chosen type, and only those, in the ink pill", () => {
    const html = list(ROWS, { status: "REQUESTED", type: "TREATMENT" });

    expect(html.match(/aria-current="true"/g)).toHaveLength(2);
    expect(html).toMatch(/aria-current="true"[^>]*>Requested</);
    expect(html).toMatch(/aria-current="true"[^>]*>Treatment</);
    expect(html.match(/border-ink bg-ink font-semibold text-paper/g)).toHaveLength(2);
  });

  it("marks All and All type when nothing is chosen", () => {
    const html = list();

    expect(html).toMatch(/aria-current="true"[^>]*>All</);
    expect(html).toMatch(/aria-current="true"[^>]*>All type</);
  });

  it("keeps the other filter when one pill is pressed, so the two work together", () => {
    const html = list(ROWS, { status: "REQUESTED", type: "TREATMENT" });

    expect(html).toContain('href="/admin/appointments?status=CONFIRMED&amp;type=TREATMENT"');
    expect(html).toContain('href="/admin/appointments?status=REQUESTED&amp;type=CONSULTATION"');
    expect(html).toContain('href="/admin/appointments?type=TREATMENT"');
    expect(html).toContain('href="/admin/appointments?status=REQUESTED"');
  });
});

describe("AdminAppointmentList, the table", () => {
  it("has the board's columns, and a hidden one for the way in", () => {
    const html = list();

    for (const heading of ["Reference", "Customer", "Service", "Asked for", "Confirmed for", "Status"]) expect(html, heading).toContain(`>${heading}</th>`);
    expect(html).toContain('<span class="sr-only">Next step</span>');
  });

  it("sits in a card, in the shared table", () => {
    const html = list();

    expect(html).toContain("overflow-hidden rounded-card border border-line-1 bg-paper");
    expect(html).toContain("<table");
    expect(html).toContain("text-[14px]!");
  });

  it("shows each appointment's reference in the mono face, the customer with their phone, and the service", () => {
    const html = list();

    expect(html).toMatch(/font-ref[^"]*"[^>]*><a [^>]*>BKG-000045<\/a>/);
    expect(html).toContain("Nethmi Perera");
    expect(html).toContain("0771234567");
    expect(html).toContain(">Hydra Facial<");
    expect(html).toContain(">Consultation<");
  });

  it("names an appointment with no service a consultation", () => {
    const noService = anAdminAppointmentRow({ type: "CONSULTATION" });
    delete noService.serviceName;

    expect(list([noService])).toContain(">Consultation<");
  });

  it("shows the day and time that were asked for, and the confirmed time or a dash", () => {
    const html = list();

    expect(html).toContain(">Sat 14 Nov, 11.00<");
    expect(html).toContain(">Thu 12 Nov, 9.30<");
    expect(html.match(/>—</g)).toHaveLength(2);
    expect(html).toMatch(/text-ink">Thu 12 Nov, 9\.30</);
    expect(html.match(/text-ink-off[^"]*">—</g)).toHaveLength(2);
  });

  it("shows each status as its chip, small, in the lifecycle's words", () => {
    const html = list();

    expect(html).toMatch(/h-6[^"]*bg-paper[^>]*>Requested</);
    expect(html).toMatch(/h-6[^"]*bg-green-tint[^>]*>Confirmed</);
    expect(html).toMatch(/h-6[^"]*bg-clay-tint[^>]*>Cancelled</);
  });

  it("opens each appointment from its row: the reference is the link and stretches over the row", () => {
    const html = list();

    for (const id of [17, 16, 15]) expect(html).toMatch(new RegExp(`<a [^>]*href="/admin/appointments/${id}"[^>]*>`));
    expect(html.match(/after:absolute after:inset-0/g)).toHaveLength(3);
    expect(html.match(/<tr class="[^"]*relative cursor-pointer/g)).toHaveLength(3);
  });

  // Decided with the developer on 2026-11-23 (easy to spot for one owner): a request that waits for her is tinted, with a white chip, as a Placed order is.
  it("tints the rows that wait for the owner (Requested) with a white chip on them, and no other row", () => {
    const html = list();

    const requests = html.match(/h-6[^"]*bg-paper[^>]*>Requested</g)!.length;

    expect(requests).toBeGreaterThan(0);
    expect(html.match(/<tr class="[^"]*bg-amber-tint/g)).toHaveLength(requests);
    expect(html).not.toContain("champagne");
  });

  it("puts a Review request button, named with the reference, on a request only, and it opens the request", () => {
    const html = list();
    const requests = html.match(/h-6[^"]*bg-paper[^>]*>Requested</g)!.length;

    expect(html.match(/>Review request</g)).toHaveLength(requests);
    const button = html.match(/<a [^>]*aria-label="Review request, BKG-\d+"[^>]*>/)?.[0] ?? "";

    expect(button).toMatch(/href="\/admin\/appointments\/\d+"/);
    expect(button).toContain("relative z-10");
  });

  it("shows the rows in the order the API gave them (newest first)", () => {
    const html = list();

    expect(html.indexOf("BKG-000045")).toBeLessThan(html.indexOf("BKG-000044"));
    expect(html.indexOf("BKG-000044")).toBeLessThan(html.indexOf("BKG-000043"));
  });

  it("ends each row with a chevron on a wide page, and drops it when the rows stack", () => {
    const html = list();

    expect(html.match(/d="m10 6 6 6-6 6"/g)).toHaveLength(3);
    expect(html).toContain("@max-[900px]/page:hidden");
  });

  it("prints a name as text, never as markup", () => {
    const html = list([anAdminAppointmentRow({ customerName: "<b>Bold</b>" })]);

    expect(html).not.toContain("<b>Bold");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt;");
  });

  it("uses only the v2 look", () => {
    const html = list();

    for (const old of ["espresso", "champagne", "ivory", "sand-", "font-display", "uppercase", "hairline", "font-mono"]) expect(html, old).not.toContain(old);
  });
});

describe("AdminAppointmentList, nothing to show", () => {
  it("says nothing is in this filter, as the board does, and draws no table", () => {
    const html = list([]);

    expect(html).toContain("Nothing in this filter");
    expect(html).toContain("Try another status or type.");
    expect(html).not.toContain("<table");
  });

  it("still shows the pills, so the filters can be changed", () => {
    expect(list([], { status: "REJECTED" })).toMatch(/<a [^>]*>All type<\/a>/);
  });
});
