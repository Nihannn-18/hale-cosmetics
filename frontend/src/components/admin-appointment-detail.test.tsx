import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminAppointmentDetail } from "@/components/admin-appointment-detail";
import { anAdminAppointment } from "@/lib/admin-appointment-fixtures";
import type { AdminAppointment } from "@/lib/admin-appointments";

const detail = (overrides: Partial<AdminAppointment> = {}) =>
  renderToStaticMarkup(
    <AdminAppointmentDetail appointment={anAdminAppointment(overrides)} actions={<p>the buttons</p>} outcome={<p>the outcome panel</p>} />,
  );

// The Appointment detail design: a way back, the reference, "Service — Customer", when it was asked for and the phone, the status
// chip, the owner's buttons, the consultation outcome on the left and the history on the right.
describe("AdminAppointmentDetail", () => {
  it("has a way back to the inbox", () => {
    const html = detail();

    expect(html).toContain("← Appointment inbox");
    expect(html).toContain('href="/admin/appointments"');
  });

  it("shows the reference, and the service and the customer as the design's heading", () => {
    const html = detail();

    expect(html).toContain("BKG-000045");
    expect(html).toContain("font-mono");
    expect(html).toMatch(/<h2[^>]*>Hydra Facial — Nethmi Perera<\/h2>/);
  });

  it("names a consultation with no service as a consultation", () => {
    const withoutService = anAdminAppointment({ type: "CONSULTATION" });
    delete withoutService.service;

    expect(renderToStaticMarkup(<AdminAppointmentDetail appointment={withoutService} actions={null} outcome={null} />)).toMatch(
      /<h2[^>]*>Consultation — Nethmi Perera<\/h2>/,
    );
  });

  it("says when it was asked for, in Colombo time, with the phone as the owner dials it", () => {
    const html = detail({ requestedStart: "2026-11-14T05:30:00Z" });

    expect(html).toContain("Requested 14 Nov 2026, 11.00 · 0771234567");
  });

  it("shows the status in the dot chip, in the lifecycle's words", () => {
    expect(detail()).toMatch(/size-\[5px\][^>]*><\/span>Requested/);
    expect(detail({ status: "CONFIRMED" })).toMatch(/Confirmed/);
  });

  it("shows the buttons and the outcome panel it is given, the buttons first", () => {
    const html = detail();

    expect(html).toContain("the buttons");
    expect(html).toContain("the outcome panel");
    expect(html.indexOf("the buttons")).toBeLessThan(html.indexOf("the outcome panel"));
  });

  it("shows the customer's contact details and notes to the owner", () => {
    const html = detail({ notes: "Pigmentation on my cheeks" });

    expect(html).toContain("nethmi@example.lk");
    expect(html).toContain("Pigmentation on my cheeks");
    expect(html).toContain("Customer");
  });

  it("shows the confirmed time and what it uses once there is one, and the owner's reason when there is one", () => {
    const html = detail({
      status: "CONFIRMED",
      confirmedStart: "2026-11-21T04:00:00Z",
      confirmedEnd: "2026-11-21T04:30:00Z",
      resource: { id: 1, name: "Owner / therapist", type: "STAFF" },
    });

    expect(html).toContain("21 Nov 2026, 9.30 to 10.00");
    expect(html).toContain("Owner / therapist");
    expect(detail({ status: "REJECTED", decisionReason: "Fully booked that afternoon" })).toContain("Fully booked that afternoon");
  });

  it("leaves out what the appointment does not hold: no notes, no confirmed time, no reason", () => {
    const html = detail();

    expect(html).not.toContain("Notes");
    expect(html).not.toContain("Confirmed for");
    expect(html).not.toContain("Confirmed time");
    expect(html).not.toContain("With");
    expect(html).not.toContain("Reason");
  });

  it("shows the history the appointment holds, under History", () => {
    const html = detail({ createdAt: "2026-11-08T08:42:00Z", requestedStart: "2026-11-14T05:30:00Z" });

    expect(html).toContain("History");
    expect(html).toContain("08 Nov 14.12");
    expect(html).toContain("Requested by the customer for 14 Nov 2026, 11.00");
  });
});
