import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BookingReceived } from "@/components/booking-received";
import { anAppointment } from "@/lib/booking-fixtures";

const view = (overrides: Parameters<typeof anAppointment>[0] = {}) => renderToStaticMarkup(<BookingReceived booking={anAppointment(overrides)} />);

// The "request received" design: what was sent, the reference, that it is not a booking yet, and the four lines of what was asked.
describe("BookingReceived", () => {
  it("says the request is received and is not a booking yet (rule R2)", () => {
    const html = view();

    expect(html).toContain("Request received");
    expect(html).toContain("This is not a booking yet");
    expect(html).toContain("we will confirm it by phone");
    expect(html).not.toMatch(/\bbooked\b/i);
  });

  it("promises no time to reply, which the owner has not confirmed", () => {
    const html = view();

    expect(html).not.toMatch(/same day|working day|within/i);
  });

  it("shows the reference in the monospaced face and the waiting chip", () => {
    const html = view();

    expect(html).toContain("BKG-000045");
    expect(html).toContain("font-mono");
    expect(html).toContain("Awaiting confirmation");
  });

  it("lists what was asked for, in Colombo time, with the practitioner left to the owner", () => {
    const html = view({ requestedStart: "2026-11-25T05:30:00Z", serviceName: "Consultation" });

    expect(html).toContain("Requested date");
    expect(html).toContain("25 Nov 2026");
    expect(html).toContain("Requested time");
    expect(html).toContain("11.00");
    expect(html).toContain("Practitioner");
    expect(html).toContain("Assigned on confirmation");
  });

  it("names the service on the first line, as 'Service' for a consultation and 'Treatment' for a treatment", () => {
    expect(view({ type: "CONSULTATION", serviceName: "Consultation" })).toMatch(/Service<\/span><span>Consultation</);
    expect(view({ type: "TREATMENT", serviceName: "Hydra Facial" })).toMatch(/Treatment<\/span><span>Hydra Facial</);
  });

  it("still reads well when the API names no service", () => {
    const withoutService = anAppointment();
    delete withoutService.serviceName;

    expect(renderToStaticMarkup(<BookingReceived booking={withoutService} />)).toMatch(/Service<\/span><span>Consultation</);
  });

  it("does not claim a confirmed time: nothing is reserved until the owner confirms", () => {
    expect(view()).not.toContain("Confirmed");
  });

  it("offers to track the request by its reference, and only the reference goes in the address", () => {
    const html = view();

    expect(html).toContain('href="/track?ref=BKG-000045"');
    expect(html).toContain("Track this request");
    expect(html).not.toContain("phone=");
  });
});
