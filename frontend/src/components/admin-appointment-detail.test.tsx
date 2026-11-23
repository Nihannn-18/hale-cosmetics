import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminAppointmentDetail } from "@/components/admin-appointment-detail";
import { anAdminAppointment } from "@/lib/admin-appointment-fixtures";
import type { AdminAppointment } from "@/lib/admin-appointments";

const detail = (overrides: Partial<AdminAppointment> = {}) =>
  renderToStaticMarkup(
    <AdminAppointmentDetail appointment={anAdminAppointment(overrides)} actions={<p>the buttons</p>} outcome={<p>the outcome panel</p>} />,
  );

// One appointment (Admin-v2-Core, "Appointment detail"): a way back, the reference with when it was sent, the status chip; on the left what
// was asked for, the outcome card and the history; on the right the customer and what the owner can do.
describe("AdminAppointmentDetail", () => {
  it("has a way back to the Appointments list", () => {
    const html = detail();

    expect(html).toMatch(/<a [^>]*href="\/admin\/appointments"[^>]*>[\s\S]*?Appointments<\/a>/);
    expect(html).not.toContain("Appointment inbox");
  });

  it("shows the reference in the mono face, and when it was sent with the service, as the board's line does", () => {
    const html = detail({ createdAt: "2026-11-14T03:42:00Z" });

    expect(html).toMatch(/font-ref[^"]*">BKG-000045<\/div>/);
    expect(html).toContain("Sent 14 Nov 2026, 09.12 · Hydra Facial · 60 min");
  });

  it("writes the hour of a log line with two digits, as the board does, in the sent line and the history", () => {
    const html = detail({ createdAt: "2026-11-23T18:31:00Z" });

    // 00.01 in Colombo the next morning
    expect(html).toContain("Sent 24 Nov 2026, 00.01 ·");
    expect(html).toMatch(/font-ref[^"]*">24 Nov 00\.01<\/span>/);
    expect(html).not.toMatch(/[^0]0\.01</);
  });

  it("has no heading of its own: the top bar's title is the page's one h1", () => {
    expect(detail()).not.toContain("<h1");
  });

  it("names a consultation with no service as a consultation", () => {
    const withoutService = anAdminAppointment({ type: "CONSULTATION" });
    delete withoutService.service;
    const html = renderToStaticMarkup(<AdminAppointmentDetail appointment={withoutService} actions={null} outcome={null} />);

    expect(html).toContain("· Consultation<");
    expect(html).toMatch(/<td[^>]*>Consultation<\/td>/);
  });

  it("shows the status in the chip, in the lifecycle's words", () => {
    expect(detail()).toMatch(/h-\[30px\][^"]*bg-amber-tint[^>]*>Requested</);
    expect(detail({ status: "CONFIRMED" })).toMatch(/bg-green-tint[^>]*>Confirmed</);
  });

  it("has What was asked for with the service, the day in words, the time and what they wrote", () => {
    const html = detail({ requestedStart: "2026-11-14T05:30:00Z", notes: "Pigmentation on my cheeks" });

    expect(html).toMatch(/<h2[^>]*>What was asked for<\/h2>/);
    expect(html).toMatch(/<th scope="row"[^>]*>Service<\/th><td[^>]*>Hydra Facial · 60 min<\/td>/);
    expect(html).toMatch(/<th scope="row"[^>]*>Day asked for<\/th><td[^>]*>Saturday 14 November 2026<\/td>/);
    expect(html).toMatch(/<th scope="row"[^>]*>Time asked for<\/th><td[^>]*>11\.00<\/td>/);
    expect(html).toContain("Pigmentation on my cheeks");
  });

  it("says Not confirmed yet in muted ink until there is a confirmed time, and Nothing written when they wrote nothing, both dark enough to read (4.5 to 1)", () => {
    const html = detail();

    expect(html).toMatch(/text-ink-3">Not confirmed yet</);
    expect(html).toMatch(/text-ink-3">Nothing written</);
    expect(html).not.toContain("text-ink-off");
  });

  it("shows the confirmed time and what it uses once there is one, and the owner's reason when there is one", () => {
    const html = detail({
      status: "CONFIRMED",
      confirmedStart: "2026-11-21T04:00:00Z",
      confirmedEnd: "2026-11-21T04:30:00Z",
      resource: { id: 1, name: "Owner / therapist", type: "STAFF" },
    });

    expect(html).toContain("Saturday 21 November 2026, 9.30 to 10.00");
    expect(html).toMatch(/<th scope="row"[^>]*>With<\/th><td[^>]*>Owner \/ therapist<\/td>/);
    expect(html).not.toContain("Not confirmed yet");
    expect(detail({ status: "REJECTED", decisionReason: "Fully booked that afternoon" })).toMatch(/<th scope="row"[^>]*>Your reason<\/th><td[^>]*>Fully booked that afternoon<\/td>/);
  });

  it("leaves out what the appointment does not hold: no resource, no reason", () => {
    const html = detail();

    expect(html).not.toContain(">With<");
    expect(html).not.toContain("Your reason");
  });

  it("shows the outcome card it is given between What was asked for and the History", () => {
    const html = detail();

    expect(html.indexOf("What was asked for")).toBeLessThan(html.indexOf("the outcome panel"));
    expect(html.indexOf("the outcome panel")).toBeLessThan(html.indexOf(">History<"));
  });

  it("shows the history the appointment holds, with the time in the mono face", () => {
    const html = detail({ createdAt: "2026-11-08T08:42:00Z", requestedStart: "2026-11-14T05:30:00Z" });

    expect(html).toMatch(/<h2[^>]*>History<\/h2>/);
    expect(html).toMatch(/font-ref[^"]*">08 Nov 14\.12<\/span>/);
    expect(html).toContain("Requested by the customer for 14 Nov 2026, 11.00");
  });

  it("has the customer's card: the name, the phone as the owner dials it, the email", () => {
    const html = detail();

    expect(html).toMatch(/<h2[^>]*>Customer<\/h2>/);
    expect(html).toContain(">Nethmi Perera<");
    expect(html).toContain("0771234567");
    expect(html).toContain("nethmi@example.lk");
  });

  it("offers Message on WhatsApp on the customer's card, a chat already started, in a new tab", () => {
    const html = detail();

    expect(html).toMatch(/<a href="https:\/\/wa\.me\/94771234567\?text=[^"]*"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*>[\s\S]*?Message on WhatsApp<\/a>/);
    expect(decodeURIComponent(html.match(/wa\.me\/94771234567\?text=([^"]*)"/)![1])).toContain("BKG-000045");
  });

  it("offers no chat for a phone it cannot build one for", () => {
    expect(detail({ customer: { id: 3, fullName: "Nethmi Perera", phone: "0771234567", email: "n@example.lk" } })).not.toContain("wa.me");
  });

  it("opens the customer from the customer's card", () => {
    expect(detail()).toMatch(/<a [^>]*href="\/admin\/customers\/3"[^>]*>Open the customer<\/a>/);
  });

  it("draws no customer chips (3 bookings, 12 orders) and no price: the appointment carries neither", () => {
    const html = detail();

    expect(html).not.toMatch(/\d+ bookings|\d+ orders/);
    expect(html).not.toContain("Rs.");
  });

  it("puts What you can do under the customer, holding the buttons it is given", () => {
    const html = detail();

    expect(html).toMatch(/<h2[^>]*>What you can do<\/h2>/);
    expect(html.indexOf(">Customer<")).toBeLessThan(html.indexOf("What you can do"));
    expect(html.indexOf("What you can do")).toBeLessThan(html.indexOf("the buttons"));
  });

  it("is two columns on a wide page and one below 900 px of the page", () => {
    const html = detail();

    expect(html).toContain("grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]");
    expect(html).toContain("@max-[900px]/page:grid-cols-1");
  });

  it("prints what the customer wrote as text, never as markup", () => {
    const html = detail({ notes: "<script>alert(1)</script>" });

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("uses only the v2 look", () => {
    const html = detail();

    for (const old of ["espresso", "champagne", "ivory", "sand-", "font-display", "uppercase", "hairline", "font-mono"]) expect(html, old).not.toContain(old);
  });
});
