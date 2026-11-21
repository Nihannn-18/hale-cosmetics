import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AppointmentStatusBadge } from "@/components/appointment-status-badge";
import { APPOINTMENT_STATUSES } from "@/lib/booking";

const html = (props: Parameters<typeof AppointmentStatusBadge>[0]) => renderToStaticMarkup(<AppointmentStatusBadge {...props} />);

// The designs' chips for a booking: a gold outline while it waits for the owner, green for Confirmed and Completed, clay for
// Rejected and Cancelled. The words are the lifecycle's.
describe("AppointmentStatusBadge", () => {
  it("says the status in the lifecycle's words", () => {
    for (const status of APPOINTMENT_STATUSES) {
      expect(html({ status }), status).toContain(status.charAt(0) + status.slice(1).toLowerCase());
    }
  });

  it("is a gold outline for a request that is waiting", () => {
    const markup = html({ status: "REQUESTED" });

    expect(markup).toContain("border-champagne-500");
    expect(markup).toContain("text-champagne-900");
    expect(markup).not.toContain("forest");
    expect(markup).not.toContain("clay");
  });

  it("is green for Confirmed and Completed", () => {
    for (const status of ["CONFIRMED", "COMPLETED"] as const) {
      expect(html({ status }), status).toContain("text-forest-700");
      expect(html({ status }), status).not.toContain("clay");
    }
  });

  it("is clay for Rejected and Cancelled", () => {
    for (const status of ["REJECTED", "CANCELLED"] as const) {
      expect(html({ status }), status).toContain("text-clay-700");
      expect(html({ status }), status).not.toContain("forest");
    }
  });

  it("has no dot in its plain form (the account list's chip, 26px high)", () => {
    const markup = html({ status: "REQUESTED" });

    expect(markup).toContain("h-[26px]");
    expect(markup).not.toContain("size-[5px]");
  });

  it("has a small dot in its dot form (the 'request received' chip, 28px high)", () => {
    const markup = html({ status: "REQUESTED", variant: "dot" });

    expect(markup).toContain("h-7");
    expect(markup).toContain("size-[5px]");
    expect(markup).toContain("bg-champagne-500");
    expect(markup).toContain('aria-hidden="true"');
  });

  it("is 22px high in its small form, as the overview's list of today's appointments draws it", () => {
    const markup = html({ status: "CONFIRMED", variant: "small" });

    expect(markup).toContain("h-[22px]");
    expect(markup).toContain("rounded-[11px]");
    expect(markup).toContain("px-[9px]");
    expect(markup).toContain("text-[9px]");
    expect(markup).not.toContain("h-6");
    expect(markup).not.toContain("size-[5px]");
    expect(markup).toContain("text-forest-700");
    expect(markup).toContain(">Confirmed<");
  });

  it("is 24px high in its compact form, as the dashboard inbox's chip is", () => {
    const markup = html({ status: "REQUESTED", variant: "compact" });

    expect(markup).toContain("h-6");
    expect(markup).toContain("px-[10px]");
    expect(markup).not.toContain("h-[26px]");
    expect(markup).not.toContain("size-[5px]");
    expect(markup).toContain("border-champagne-500");
  });

  it("can say something else than the status word, as the design's 'Awaiting confirmation'", () => {
    const markup = html({ status: "REQUESTED", variant: "dot", label: "Awaiting confirmation" });

    expect(markup).toContain("Awaiting confirmation");
    expect(markup).not.toContain(">Requested<");
  });
});
