import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AppointmentStatusCard } from "@/components/appointment-status-card";
import { anAppointment } from "@/lib/booking-fixtures";

const card = (overrides: Parameters<typeof anAppointment>[0] = {}) =>
  renderToStaticMarkup(<AppointmentStatusCard booking={anAppointment(overrides)} />);

// What the Track page shows for a booking request (Public-v2-Shopping, "Track", a booking): the reference, what was asked for and when, the
// status chip, the API's sentence in a tinted box, and the details, with the confirmed time once the owner has confirmed.
describe("AppointmentStatusCard", () => {
  it("shows the reference in the mono face and the service, with when it was requested", () => {
    const html = card({ serviceName: "Hydra Facial", type: "TREATMENT", requestedStart: "2026-11-25T05:30:00Z" });

    expect(html).toMatch(/<div class="[^"]*font-ref[^"]*">BKG-000045</);
    expect(html).toContain("Hydra Facial · requested 25 Nov 2026, 11.00");
  });

  it("lists the details: the service, the requested date and time, and the confirmed time", () => {
    const html = card({ serviceName: "Hydra Facial", requestedStart: "2026-11-25T05:30:00Z" });

    expect(html).toMatch(/Service<\/th><td[^>]*>Hydra Facial</);
    expect(html).toMatch(/Requested date<\/th><td[^>]*>25 Nov 2026</);
    expect(html).toMatch(/Requested time<\/th><td[^>]*>11\.00</);
    expect(html).toContain(">Confirmed time<");
  });

  it("shows the status chip and the API's own sentence for it, in a box tinted for the status", () => {
    const html = card({ status: "REQUESTED", message: "Your request is pending. We will confirm it with you." });

    expect(html).toMatch(/bg-amber-tint text-amber[^"]*">Requested</);
    expect(html).toMatch(/<div class="[^"]*bg-amber-tint[^"]*">Your request is pending. We will confirm it with you.</);
    expect(html).toContain("Status: Requested");
  });

  it("says a request has no confirmed time yet, because nothing is reserved until the owner confirms (rule R2)", () => {
    const html = card({ status: "REQUESTED" });

    expect(html).toMatch(/Confirmed time<\/th><td[^>]*>Not confirmed yet</);
  });

  it("shows the confirmed time once the owner has confirmed", () => {
    const html = card({
      status: "CONFIRMED",
      message: "Your appointment is confirmed.",
      confirmedStart: "2026-11-26T04:00:00Z",
      confirmedEnd: "2026-11-26T04:30:00Z",
    });

    expect(html).toMatch(/Confirmed time<\/th><td[^>]*>26 Nov 2026, 9\.30 to 10\.00</);
    expect(html).toContain("Your appointment is confirmed.");
    expect(html).toContain("bg-green-tint");
    expect(html).not.toContain("Not confirmed yet");
  });

  it("shows a confirmed start with no end as just the start", () => {
    const html = card({ status: "CONFIRMED", confirmedStart: "2026-11-26T04:00:00Z" });

    expect(html).toContain("26 Nov 2026, 9.30<");
    expect(html).not.toContain(" to ");
  });

  it("shows a rejection or a cancellation in clay, with no time", () => {
    for (const status of ["REJECTED", "CANCELLED"] as const) {
      const html = card({ status, message: "This appointment was cancelled." });

      expect(html, status).toContain("bg-clay-tint");
      expect(html, status).toContain("Not confirmed yet");
    }
  });

  it("copes with a request that has no service", () => {
    const noService = anAppointment();
    delete noService.serviceName;

    expect(renderToStaticMarkup(<AppointmentStatusCard booking={noService} />)).toContain("Consultation · requested");
  });

  it("has no first-round tokens", () => {
    expect(card()).not.toMatch(/espresso|champagne|font-mono|forest|clay-700|uppercase/);
  });
});
