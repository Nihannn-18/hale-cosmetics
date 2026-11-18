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

// The Bookings tab of the Account design: the service in the display face, "14 Nov 2026, 11.00 · BKG-…" under it, and the
// status chip on the right. A request is shown as Requested until the owner confirms it (rule R2).
describe("BookingHistory", () => {
  it("shows each booking's service, when and reference, as the design's row does", () => {
    const html = list();

    expect(html).toContain("Hydra Facial");
    expect(html).toContain("14 Nov 2026, 11.00 · BKG-000045");
    expect(html).toContain("28 Oct 2026, 15.30 · BKG-000031");
  });

  it("names a booking with no service as a consultation", () => {
    expect(list()).toContain("02 Oct 2026, 10.00 · BKG-000020");
    expect(renderToStaticMarkup(<BookingHistory bookings={[ROWS[2]]} />)).toContain("Consultation");
  });

  it("shows each status in the lifecycle's words with the design's colours", () => {
    const html = list();

    expect(html).toContain("Requested");
    expect(html).toContain("Completed");
    expect(html).toContain("Cancelled");
    expect(html).toContain("border-champagne-500");
    expect(html).toContain("text-forest-700");
    expect(html).toContain("text-clay-700");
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

    expect(html).toContain("15 Nov 2026, 14.00 · BKG-000045");
    expect(html).not.toContain("14 Nov 2026");
  });

  it("says there are no bookings yet, and offers to request a consultation", () => {
    const html = list([]);

    expect(html).toContain("No bookings yet");
    expect(html).toContain("Consultations and treatments you request while you are logged in will show here.");
    expect(html).toContain("Request a consultation");
    expect(html).toContain('href="/consultation"');
    expect(html).not.toContain("<li");
  });
});
