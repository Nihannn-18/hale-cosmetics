import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AppointmentStatusCard } from "@/components/appointment-status-card";
import { anAppointment } from "@/lib/booking-fixtures";

const card = (overrides: Parameters<typeof anAppointment>[0] = {}) =>
  renderToStaticMarkup(<AppointmentStatusCard booking={anAppointment(overrides)} />);

// What the Track page shows for a booking request. The designs only draw an order here, so this uses the same card with the
// facts of a booking: the reference, what was asked for, the status and, once the owner has confirmed, the time.
describe("AppointmentStatusCard", () => {
  it("shows the reference in the monospaced face and the service", () => {
    const html = card({ serviceName: "Hydra Facial", type: "TREATMENT" });

    expect(html).toContain("BKG-000045");
    expect(html).toContain("font-mono");
    expect(html).toContain("Hydra Facial");
  });

  it("says what was asked for, in Colombo time", () => {
    const html = card({ requestedStart: "2026-11-25T05:30:00Z" });

    expect(html).toContain("Requested 25 Nov 2026 · 11.00");
  });

  it("shows the status chip and the API's own sentence for it", () => {
    const html = card({ status: "REQUESTED", message: "Your request is pending. We will confirm it with you." });

    expect(html).toContain("Requested");
    expect(html).toContain("Your request is pending. We will confirm it with you.");
    expect(html).toContain("border-champagne-500");
    expect(html).toContain("Status: Requested");
  });

  it("shows no confirmed time for a request, because nothing is reserved until the owner confirms (rule R2)", () => {
    expect(card({ status: "REQUESTED" })).not.toContain("Confirmed time");
  });

  it("shows the confirmed time once the owner has confirmed", () => {
    const html = card({
      status: "CONFIRMED",
      message: "Your appointment is confirmed.",
      confirmedStart: "2026-11-26T04:00:00Z",
      confirmedEnd: "2026-11-26T04:30:00Z",
    });

    expect(html).toContain("Confirmed time");
    expect(html).toContain("26 Nov 2026, 9.30 to 10.00");
    expect(html).toContain("Your appointment is confirmed.");
    expect(html).toContain("text-forest-700");
  });

  it("shows a confirmed start with no end as just the start", () => {
    const html = card({ status: "CONFIRMED", confirmedStart: "2026-11-26T04:00:00Z" });

    expect(html).toContain("26 Nov 2026, 9.30");
    expect(html).not.toContain(" to ");
  });

  it("shows a rejection or a cancellation in clay, with no time", () => {
    for (const status of ["REJECTED", "CANCELLED"] as const) {
      const html = card({ status, message: "This appointment was cancelled." });

      expect(html, status).toContain("text-clay-700");
      expect(html, status).not.toContain("Confirmed time");
    }
  });

  it("copes with a request that has no service", () => {
    const noService = anAppointment();
    delete noService.serviceName;

    expect(renderToStaticMarkup(<AppointmentStatusCard booking={noService} />)).toContain("Consultation");
  });
});
