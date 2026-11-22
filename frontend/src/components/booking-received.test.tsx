import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BookingReceived } from "@/components/booking-received";
import { anAppointment } from "@/lib/booking-fixtures";

const view = (overrides: Parameters<typeof anAppointment>[0] = {}) => renderToStaticMarkup(<BookingReceived booking={anAppointment(overrides)} />);

// The "request received" page (Public-v2-Booking): what was sent, the reference, that it is not a booking yet, and what was asked for.
describe("BookingReceived", () => {
  it("says the request is in, by kind, with the tick", () => {
    expect(view({ type: "CONSULTATION" })).toMatch(/<h1[^>]*>Your consultation request is in<\/h1>/);
    expect(view({ type: "TREATMENT", serviceName: "Hydra Facial" })).toMatch(/<h1[^>]*>Your treatment request is in<\/h1>/);
    expect(view()).toContain("size-[84px]");
  });

  it("says it is not a booking yet (rule R2), that we call to agree a time, and that the confirmed time will appear against the reference", () => {
    const html = view();

    expect(html).toContain("This is not a booking yet.");
    expect(html).toContain("We call you on the number you gave us to agree a time, and the confirmed time appears against this reference.");
    expect(html).not.toMatch(/\bbooked\b/i);
  });

  it("promises no time to reply, which the owner has not confirmed", () => {
    expect(view()).not.toMatch(/same day|working day|within/i);
  });

  it("shows the reference in the mono face and the Requested chip (the status word is Requested everywhere)", () => {
    const html = view();

    expect(html).toMatch(/<div class="[^"]*font-ref text-\[22px\][^"]*">BKG-000045</);
    expect(html).toMatch(/bg-amber-tint text-amber[^"]*">Requested</);
    expect(html).not.toContain("Awaiting confirmation");
  });

  it("lists what was asked for: the service, the day in words, the time in Colombo's clock, and no confirmed time yet", () => {
    const html = view({ requestedStart: "2026-11-25T05:30:00Z", serviceName: "Consultation" });

    expect(html).toMatch(/Service<\/th><td[^>]*>Consultation</);
    expect(html).toMatch(/Requested day<\/th><td[^>]*>Wednesday 25 November 2026</);
    expect(html).toMatch(/Requested time<\/th><td[^>]*>11\.00</);
    expect(html).toMatch(/Confirmed time<\/th><td[^>]*>Not confirmed yet</);
  });

  it("names the treatment when it is one, and still reads well when the API names no service", () => {
    expect(view({ type: "TREATMENT", serviceName: "Hydra Facial" })).toMatch(/Service<\/th><td[^>]*>Hydra Facial</);

    const withoutService = anAppointment();
    delete withoutService.serviceName;
    expect(renderToStaticMarkup(<BookingReceived booking={withoutService} />)).toMatch(/Service<\/th><td[^>]*>Consultation</);
  });

  it("offers to check the reference, which opens the track page with only the reference in the address, and a way back to the treatments", () => {
    const html = view();

    expect(html).toMatch(/<a [^>]*href="\/track\?ref=BKG-000045"[^>]*>Check this reference</);
    expect(html).toMatch(/<a [^>]*href="\/treatments"[^>]*>Back to treatments</);
    expect(html).not.toContain("phone=");
  });

  it("is centred in a column of 760 px, with no first-round tokens", () => {
    const html = view();

    expect(html).toContain("max-w-[760px]");
    expect(html).not.toMatch(/espresso|champagne|font-mono|font-display|uppercase|tracking-\[0\.18em\]/);
  });
});
