import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminAppointmentList } from "@/components/admin-appointment-list";
import { anAdminAppointmentRow } from "@/lib/admin-appointment-fixtures";
import type { AdminAppointmentRow } from "@/lib/admin-appointments";
import type { AppointmentStatus, AppointmentType } from "@/lib/booking";

const ROWS: AdminAppointmentRow[] = [
  anAdminAppointmentRow({ id: 17, refNo: "BKG-000045", customerName: "Nethmi Perera", serviceName: "Hydra Facial", requestedStart: "2026-11-14T05:30:00Z" }),
  anAdminAppointmentRow({ id: 16, refNo: "BKG-000044", type: "CONSULTATION", customerName: "Dinuka Jayawardena", serviceName: "Consultation", requestedStart: "2026-11-12T04:00:00Z", status: "CONFIRMED", confirmedStart: "2026-11-12T04:00:00Z" }),
  anAdminAppointmentRow({ id: 15, refNo: "BKG-000043", customerName: "Kavindi Rathnayake", requestedStart: "2026-11-05T04:30:00Z", status: "CANCELLED" }),
];

type Filters = { status?: AppointmentStatus; type?: AppointmentType };
const list = (appointments: AdminAppointmentRow[] = ROWS, filters: Filters = {}) =>
  renderToStaticMarkup(<AdminAppointmentList appointments={appointments} status={filters.status} type={filters.type} />);

// The Appointment inbox design: status pills (the chosen one dark) and type pills on the right, then a table where each row
// opens the appointment, with the requests that wait for the owner tinted gold.
describe("AdminAppointmentList, the pills", () => {
  it("has the design's status pills and type pills", () => {
    const html = list();

    for (const label of ["All", "Requested", "Confirmed", "Completed", "Rejected", "Cancelled", "All type", "Consultation", "Treatment"]) {
      expect(html, label).toContain(`>${label}</a>`);
    }
    expect(html).not.toContain("Rescheduled");
  });

  it("marks the chosen status and the chosen type, and only those, in the dark pill", () => {
    const html = list(ROWS, { status: "REQUESTED", type: "TREATMENT" });

    expect(html.match(/aria-current="page"/g)).toHaveLength(2);
    expect(html).toMatch(/aria-current="page"[^>]*>Requested</);
    expect(html).toMatch(/aria-current="page"[^>]*>Treatment</);
    expect(html.match(/bg-espresso-900 /g)).toHaveLength(2);
  });

  it("marks All and All type when nothing is chosen", () => {
    const html = list();

    expect(html).toMatch(/aria-current="page"[^>]*>All</);
    expect(html).toMatch(/aria-current="page"[^>]*>All type</);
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
  it("has the design's columns", () => {
    const html = list();

    for (const heading of ["Reference", "Customer", "Type", "Requested", "Status"]) expect(html, heading).toContain(`>${heading}</div>`);
  });

  it("shows each appointment's reference, customer, service, the time that was asked for, and status", () => {
    const html = list();

    expect(html).toContain("BKG-000045");
    expect(html).toContain("font-mono");
    expect(html).toContain("Nethmi Perera");
    expect(html).toContain("Hydra Facial");
    expect(html).toContain("14 Nov, 11.00");
    expect(html).toContain("12 Nov, 9.30");
    expect(html).toContain("Requested");
    expect(html).toContain("Confirmed");
    expect(html).toContain("Cancelled");
  });

  it("shows the service twice, under the customer's name for a narrow screen and in the Type column for a wide one", () => {
    const html = list([ROWS[0]]);

    expect(html.match(/Hydra Facial/g)).toHaveLength(2);
    expect(html).toMatch(/min-\[900px\]:block">Hydra Facial</);
  });

  it("names an appointment with no service a consultation, in both places", () => {
    const noService = anAdminAppointmentRow({ type: "CONSULTATION" });
    delete noService.serviceName;
    const html = list([noService]);

    expect(html).toMatch(/min-\[900px\]:block">Consultation</);
    expect(html).toMatch(/min-\[900px\]:hidden">Consultation</);
  });

  it("opens each appointment from its row", () => {
    const html = list();

    for (const id of [17, 16, 15]) expect(html).toContain(`href="/admin/appointments/${id}"`);
  });

  it("tints the requests that wait for the owner, and no other row", () => {
    const html = list();

    expect(html.match(/bg-champagne-500\/5/g)).toHaveLength(1);
    expect(html.indexOf("bg-champagne-500/5")).toBeLessThan(html.indexOf("BKG-000044"));
  });

  it("shows the rows in the order the API gave them (newest first)", () => {
    const html = list();

    expect(html.indexOf("BKG-000045")).toBeLessThan(html.indexOf("BKG-000044"));
    expect(html.indexOf("BKG-000044")).toBeLessThan(html.indexOf("BKG-000043"));
  });

  it("uses the compact chip, 24px high, as the design's inbox does", () => {
    expect(list()).toContain("h-6");
  });

  it("drops the Type column on a narrow screen and shows the service under the customer instead", () => {
    const html = list();

    expect(html).toContain("hidden min-[900px]:block");
    expect(html).toContain("min-[900px]:hidden");
  });
});

describe("AdminAppointmentList, nothing to show", () => {
  it("says nothing is in this view, as the design does, and draws no table", () => {
    const html = list([]);

    expect(html).toContain("Nothing in this view");
    expect(html).toContain("No appointments match these filters.");
    expect(html).not.toContain(">Reference</div>");
  });

  it("still shows the pills, so the filters can be changed", () => {
    expect(list([], { status: "REJECTED" })).toContain(">All type</a>");
  });
});
