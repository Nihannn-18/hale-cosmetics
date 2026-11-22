import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BookingHistory } from "@/components/booking-history";
import type { AppointmentSummary } from "@/lib/my-appointments";

const ROWS: AppointmentSummary[] = [
  { refNo: "BKG-000045", type: "TREATMENT", status: "REQUESTED", serviceName: "Hydra Facial", requestedStart: "2026-11-14T05:30:00Z", createdAt: "2026-11-10T04:00:00Z" },
  { refNo: "BKG-000031", type: "CONSULTATION", status: "COMPLETED", serviceName: "Consultation", requestedStart: "2026-10-28T10:00:00Z", confirmedStart: "2026-10-28T10:00:00Z", createdAt: "2026-10-20T04:00:00Z" },
  { refNo: "BKG-000020", type: "TREATMENT", status: "CANCELLED", requestedStart: "2026-10-02T04:30:00Z", createdAt: "2026-09-25T04:00:00Z" },
];

const list = (bookings: AppointmentSummary[] = ROWS) => renderToStaticMarkup(<BookingHistory bookings={bookings} />);

// The Bookings tab of the Account board (Public-v2-Booking): the reference in the mono face, the service, when, and the status chip on the
// right. A request is shown as Requested until the owner confirms it (rule R2), and the page says so under the list.
describe("BookingHistory", () => {
  it("shows each booking's reference in the mono face, then its service, then when, as the board's row does", () => {
    const html = list();

    expect(html).toMatch(/font-ref[^"]*"[^>]*>BKG-000045</);
    expect(html).toContain("Hydra Facial");
    expect(html).toContain("14 Nov 2026, 11.00");
    expect(html).toContain("28 Oct 2026, 15.30");
    expect(html.indexOf("BKG-000045")).toBeLessThan(html.indexOf("Hydra Facial"));
    expect(html.indexOf("Hydra Facial")).toBeLessThan(html.indexOf("14 Nov 2026, 11.00"));
  });

  it("names a booking with no service as a consultation", () => {
    expect(list()).toContain("02 Oct 2026, 10.00");
    expect(renderToStaticMarkup(<BookingHistory bookings={[ROWS[2]]} />)).toContain(">Consultation<");
  });

  it("shows each status in the lifecycle's words with the design's colours", () => {
    const html = list();

    expect(html).toContain("Requested");
    expect(html).toContain("Completed");
    expect(html).toContain("Cancelled");
    expect(html).toContain("text-green");
    expect(html).toContain("text-clay");
    for (const old of ["champagne", "forest-", "clay-700"]) expect(html).not.toContain(old);
  });

  it("is a list of rows, in the order the API gave them (newest first)", () => {
    const html = list();

    expect(html.match(/<li/g)).toHaveLength(3);
    expect(html.indexOf("BKG-000045")).toBeLessThan(html.indexOf("BKG-000031"));
    expect(html.indexOf("BKG-000031")).toBeLessThan(html.indexOf("BKG-000020"));
  });

  it("shows a confirmed appointment at the time the owner confirmed, not the time that was asked for", () => {
    const html = renderToStaticMarkup(
      <BookingHistory bookings={[{ ...ROWS[0], status: "CONFIRMED", confirmedStart: "2026-11-15T08:30:00Z" }]} />,
    );

    expect(html).toContain("15 Nov 2026, 14.00");
    expect(html).not.toContain("14 Nov 2026");
  });

  it("says under the list that a request is not a booking until the status reads Confirmed (rule R2)", () => {
    const html = list();

    expect(html).toContain("A request is not a booking. Until the status reads Confirmed, the time beside it is the one you asked for, not one we have agreed.");
    expect(html.indexOf("</ul>")).toBeLessThan(html.indexOf("A request is not a booking."));
    expect(list([])).not.toContain("A request is not a booking.");
  });

  it("says there are no bookings yet, and offers to request a consultation", () => {
    const html = list([]);

    expect(html).toContain("No bookings yet");
    expect(html).toContain("Consultations and treatments you have asked for appear here, with the time once we have confirmed it.");
    expect(html).toContain("Request a consultation");
    expect(html).toContain('href="/consultation"');
    expect(html).not.toContain("<li");
  });
});
