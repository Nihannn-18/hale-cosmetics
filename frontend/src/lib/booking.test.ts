import { describe, expect, it } from "vitest";

import {
  APPOINTMENT_STATUSES,
  appointmentStatusWord,
  appointmentTone,
  isBookingReference,
  looksLikeAnAppointment,
} from "@/lib/booking";
import { anAppointment } from "@/lib/booking-fixtures";

describe("looksLikeAnAppointment", () => {
  it("accepts what the API answers after a request", () => {
    expect(looksLikeAnAppointment(anAppointment())).toBe(true);
  });

  it("accepts a confirmed appointment with its times and one with no service", () => {
    expect(
      looksLikeAnAppointment(anAppointment({ status: "CONFIRMED", confirmedStart: "2026-11-25T05:30:00Z", confirmedEnd: "2026-11-25T06:00:00Z" })),
    ).toBe(true);
    const noService = anAppointment();
    delete noService.serviceName;
    expect(looksLikeAnAppointment(noService)).toBe(true);
  });

  it("accepts every status of the lifecycle and both types", () => {
    for (const status of APPOINTMENT_STATUSES) expect(looksLikeAnAppointment(anAppointment({ status })), status).toBe(true);
    expect(looksLikeAnAppointment(anAppointment({ type: "TREATMENT" }))).toBe(true);
  });

  it("refuses anything that is not an appointment, so a page never draws from something else", () => {
    const good = anAppointment();
    const bad: unknown[] = [
      null,
      undefined,
      "BKG-1",
      42,
      [],
      {},
      { ...good, refNo: 42 },
      { ...good, status: "RESCHEDULED" },
      { ...good, status: "requested" },
      { ...good, type: "MASSAGE" },
      { ...good, requestedStart: 5 },
      { ...good, message: undefined },
      { ...good, createdAt: undefined },
      { ...good, serviceName: 7 },
      { ...good, confirmedStart: 7 },
      { ...good, confirmedEnd: false },
    ];
    for (const value of bad) expect(looksLikeAnAppointment(value), JSON.stringify(value)).toBe(false);
  });
});

// The words are the lifecycle's own (CLAUDE.md), so the owner's screens and the customer's say the same thing.
describe("appointmentStatusWord", () => {
  it("says each status in the lifecycle's words", () => {
    expect(appointmentStatusWord("REQUESTED")).toBe("Requested");
    expect(appointmentStatusWord("CONFIRMED")).toBe("Confirmed");
    expect(appointmentStatusWord("COMPLETED")).toBe("Completed");
    expect(appointmentStatusWord("REJECTED")).toBe("Rejected");
    expect(appointmentStatusWord("CANCELLED")).toBe("Cancelled");
  });

  it("has no Rescheduled, because rescheduling is an action and not a status", () => {
    expect(APPOINTMENT_STATUSES).toEqual(["REQUESTED", "CONFIRMED", "COMPLETED", "REJECTED", "CANCELLED"]);
  });
});

// The design's chip colours: gold outline for a request that is waiting, green for good news, clay for bad.
describe("appointmentTone", () => {
  it("is pending for a request", () => {
    expect(appointmentTone("REQUESTED")).toBe("pending");
  });

  it("is good for Confirmed and Completed", () => {
    expect(appointmentTone("CONFIRMED")).toBe("good");
    expect(appointmentTone("COMPLETED")).toBe("good");
  });

  it("is bad for Rejected and Cancelled", () => {
    expect(appointmentTone("REJECTED")).toBe("bad");
    expect(appointmentTone("CANCELLED")).toBe("bad");
  });
});

describe("isBookingReference", () => {
  it("knows a booking reference by its BKG- start, in any case and with spaces around it", () => {
    expect(isBookingReference("BKG-000045")).toBe(true);
    expect(isBookingReference("bkg-000045")).toBe(true);
    expect(isBookingReference("  Bkg-000045 ")).toBe(true);
  });

  it("does not take an order reference or anything else for one", () => {
    expect(isBookingReference("ORD-000123")).toBe(false);
    expect(isBookingReference("")).toBe(false);
    expect(isBookingReference("BKG")).toBe(false);
    expect(isBookingReference("XBKG-1")).toBe(false);
    expect(isBookingReference("123-BKG-1")).toBe(false);
  });
});
