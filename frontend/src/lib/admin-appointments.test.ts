import { describe, expect, it } from "vitest";

import {
  ADMIN_APPOINTMENTS_PAGE_SIZE,
  APPOINTMENT_STATUS_FILTERS,
  APPOINTMENT_TYPE_FILTERS,
  actionButtonLabel,
  actionNote,
  clockStamp,
  sentWhen,
  actionTone,
  closedNote,
  appointmentsHref,
  eligibilityText,
  historyFor,
  orderedActions,
  outcomeLabel,
  parseAppointmentId,
  parseAppointmentStatus,
  parseAppointmentType,
  requestedWhen,
} from "@/lib/admin-appointments";
import { anAdminAppointment } from "@/lib/admin-appointment-fixtures";

describe("the filters of the inbox", () => {
  it("are the design's: All and the five statuses, then All type, Consultation and Treatment", () => {
    expect(APPOINTMENT_STATUS_FILTERS.map((filter) => filter.label)).toEqual(["All", "Requested", "Confirmed", "Completed", "Rejected", "Cancelled"]);
    expect(APPOINTMENT_STATUS_FILTERS.map((filter) => filter.status)).toEqual([undefined, "REQUESTED", "CONFIRMED", "COMPLETED", "REJECTED", "CANCELLED"]);
    expect(APPOINTMENT_TYPE_FILTERS.map((filter) => filter.label)).toEqual(["All type", "Consultation", "Treatment"]);
    expect(APPOINTMENT_TYPE_FILTERS.map((filter) => filter.type)).toEqual([undefined, "CONSULTATION", "TREATMENT"]);
  });

  it("have no Rescheduled, because rescheduling is an action and the appointment stays Confirmed", () => {
    expect(APPOINTMENT_STATUS_FILTERS.map((filter) => filter.label)).not.toContain("Rescheduled");
  });

  it("show a page of 20, like the orders", () => {
    expect(ADMIN_APPOINTMENTS_PAGE_SIZE).toBe(20);
  });
});

describe("parseAppointmentStatus and parseAppointmentType", () => {
  it("take the API's words exactly, and nothing else", () => {
    expect(parseAppointmentStatus("REQUESTED")).toBe("REQUESTED");
    expect(parseAppointmentStatus("CANCELLED")).toBe("CANCELLED");
    for (const value of [undefined, "", "requested", "RESCHEDULED", "x"]) expect(parseAppointmentStatus(value), String(value)).toBeUndefined();
    expect(parseAppointmentType("TREATMENT")).toBe("TREATMENT");
    expect(parseAppointmentType("CONSULTATION")).toBe("CONSULTATION");
    for (const value of [undefined, "", "treatment", "SPA"]) expect(parseAppointmentType(value), String(value)).toBeUndefined();
  });

  it("take the first when the address repeats a filter", () => {
    expect(parseAppointmentStatus(["CONFIRMED", "REQUESTED"])).toBe("CONFIRMED");
    expect(parseAppointmentStatus(["x", "REQUESTED"])).toBeUndefined();
    expect(parseAppointmentType(["TREATMENT", "CONSULTATION"])).toBe("TREATMENT");
  });
});

describe("appointmentsHref", () => {
  it("is the plain list with no filter and no page", () => {
    expect(appointmentsHref({})).toBe("/admin/appointments");
  });

  it("adds the status and the type", () => {
    expect(appointmentsHref({ status: "REQUESTED" })).toBe("/admin/appointments?status=REQUESTED");
    expect(appointmentsHref({ type: "TREATMENT" })).toBe("/admin/appointments?type=TREATMENT");
    expect(appointmentsHref({ status: "CONFIRMED", type: "CONSULTATION" })).toBe("/admin/appointments?status=CONFIRMED&type=CONSULTATION");
  });

  it("adds a page only from the second, so the first page's address has none", () => {
    expect(appointmentsHref({ page: 1 })).toBe("/admin/appointments");
    expect(appointmentsHref({ page: 2 })).toBe("/admin/appointments?page=2");
    expect(appointmentsHref({ status: "REQUESTED", type: "TREATMENT", page: 3 })).toBe("/admin/appointments?status=REQUESTED&type=TREATMENT&page=3");
  });
});

describe("parseAppointmentId", () => {
  it("takes a plain id, and refuses anything that cannot be one so the page can answer 404 without asking the API", () => {
    expect(parseAppointmentId("17")).toBe(17);
    for (const text of ["", "0", "017", "-1", "1.5", "abc", "17/confirm", "9999999999999999"]) expect(parseAppointmentId(text), text).toBeNull();
  });
});

// The owner's buttons come from what the API says the appointment may do (actions), so the lifecycle lives in one place. The
// design draws them in this order, with Confirm dark and Reject and Cancel in clay.
describe("orderedActions", () => {
  it("puts the API's actions in the design's order: Confirm, Reschedule, Mark completed, Reject, Cancel", () => {
    expect(orderedActions(["CONFIRM", "REJECT", "CANCEL"])).toEqual(["CONFIRM", "REJECT", "CANCEL"]);
    expect(orderedActions(["CANCEL", "COMPLETE", "RESCHEDULE"])).toEqual(["RESCHEDULE", "COMPLETE", "CANCEL"]);
  });

  it("keeps the design's order even for all five at once", () => {
    expect(orderedActions(["CANCEL", "REJECT", "COMPLETE", "RESCHEDULE", "CONFIRM"])).toEqual(["CONFIRM", "RESCHEDULE", "COMPLETE", "REJECT", "CANCEL"]);
  });

  it("keeps only what the API sent, and nothing for a finished appointment", () => {
    expect(orderedActions([])).toEqual([]);
    expect(orderedActions(["COMPLETE"])).toEqual(["COMPLETE"]);
  });
});

describe("actionButtonLabel and actionTone", () => {
  it("words the buttons as the board does (Admin-v2-Core, What you can do)", () => {
    expect(actionButtonLabel("CONFIRM")).toBe("Confirm this appointment");
    expect(actionButtonLabel("RESCHEDULE")).toBe("Reschedule");
    expect(actionButtonLabel("COMPLETE")).toBe("Mark as completed");
    expect(actionButtonLabel("REJECT")).toBe("Reject this request");
    expect(actionButtonLabel("CANCEL")).toBe("Cancel this appointment");
  });

  it("draws the first move of a status dark (Confirm, Reschedule) and every other plain", () => {
    expect(actionTone("CONFIRM")).toBe("primary");
    expect(actionTone("RESCHEDULE")).toBe("primary");
    expect(actionTone("REJECT")).toBe("plain");
    expect(actionTone("CANCEL")).toBe("plain");
    expect(actionTone("COMPLETE")).toBe("plain");
  });
});

describe("closedNote and actionNote", () => {
  it("says a finished appointment is finished, in the board's words", () => {
    expect(closedNote("COMPLETED")).toBe("This appointment is completed. Nothing more can be done to it from here.");
    expect(closedNote("REJECTED")).toBe("This appointment is rejected. Nothing more can be done to it from here.");
    expect(closedNote("CANCELLED")).toBe("This appointment is cancelled. Nothing more can be done to it from here.");
  });

  it("explains what the buttons do, and never says the customer is told: the website sends no message in v1", () => {
    for (const status of ["REQUESTED", "CONFIRMED"] as const) {
      expect(actionNote(status), status).toContain("Message on WhatsApp");
      expect(actionNote(status), status).not.toMatch(/is told|are told|tells the customer|tell the customer$/i);
    }
    expect(actionNote("REQUESTED")).toContain("makes this a booking");
    expect(actionNote("CONFIRMED")).toContain("keeps the appointment Confirmed");
    expect(actionNote("COMPLETED")).toBe("The record stays here for your own reference.");
  });
});

describe("outcomeLabel", () => {
  it("says the three outcomes as the design's form does", () => {
    expect(outcomeLabel("SUITABLE")).toBe("Suitable");
    expect(outcomeLabel("NOT_SUITABLE")).toBe("Not suitable");
    expect(outcomeLabel("FOLLOW_UP")).toBe("Follow-up needed");
  });
});

describe("eligibilityText", () => {
  it("says whether the customer may request treatments, and why not", () => {
    expect(eligibilityText({ eligible: true, reason: null })).toBe("May request treatments");
    expect(eligibilityText({ eligible: false, reason: "NO_CONSULTATION" })).toBe("No consultation outcome recorded yet");
    expect(eligibilityText({ eligible: false, reason: "NOT_SUITABLE" })).toBe("Last outcome: not suitable");
    expect(eligibilityText({ eligible: false, reason: "FOLLOW_UP_NEEDED" })).toBe("Last outcome: follow-up needed");
    expect(eligibilityText({ eligible: false, reason: "REVOKED" })).toBe("Outcome revoked");
  });
});

describe("requestedWhen", () => {
  it("shows what the customer asked for as the design's inbox does, in Colombo time", () => {
    expect(requestedWhen("2026-11-14T05:30:00Z")).toBe("14 Nov, 11.00");
    expect(requestedWhen("2026-11-12T04:00:00Z")).toBe("12 Nov, 9.30");
  });
});

// The design's History is an event log; v1 keeps none, so this lists what the appointment itself holds, in the order it
// happened, with a time only where the API gave one.
describe("historyFor", () => {
  it("starts with the request, at the time it was made, for the time that was asked for", () => {
    const items = historyFor(anAdminAppointment({ createdAt: "2026-11-08T08:42:00Z", requestedStart: "2026-11-14T05:30:00Z" }));

    expect(items).toEqual([{ when: "08 Nov 14.12", what: "Requested by the customer for 14 Nov 2026, 11.00" }]);
  });

  it("adds the confirmed time and what it uses for a confirmed appointment, with no made-up time of confirming", () => {
    const items = historyFor(
      anAdminAppointment({
        status: "CONFIRMED",
        confirmedStart: "2026-11-21T04:00:00Z",
        confirmedEnd: "2026-11-21T04:30:00Z",
        resource: { id: 1, name: "Owner / therapist", type: "STAFF" },
      }),
    );

    expect(items[1]).toEqual({ when: null, what: "Confirmed for 21 Nov 2026, 9.30 to 10.00 — Owner / therapist" });
  });

  it("keeps the confirmed time in the history once the appointment is completed", () => {
    const items = historyFor(
      anAdminAppointment({
        status: "COMPLETED",
        confirmedStart: "2026-11-21T04:00:00Z",
        confirmedEnd: "2026-11-21T04:30:00Z",
        resource: { id: 1, name: "Owner / therapist", type: "STAFF" },
      }),
    );

    expect(items.map((item) => item.what)).toEqual([
      "Requested by the customer for 14 Nov 2026, 11.00",
      "Confirmed for 21 Nov 2026, 9.30 to 10.00 — Owner / therapist",
      "Completed",
    ]);
  });

  it("adds the consultation outcome, and its being revoked", () => {
    const record = { id: 5, appointmentId: 17, customerId: 3, outcome: "SUITABLE" as const, revoked: false, createdAt: "2026-10-28T10:28:00Z" };

    expect(historyFor(anAdminAppointment({ consultationRecord: record })).at(-1)).toEqual({
      when: "28 Oct 15.58",
      what: "Consultation outcome recorded — Suitable",
    });
    const revoked = historyFor(anAdminAppointment({ consultationRecord: { ...record, revoked: true, revokedReason: "Skin changed" } }));
    expect(revoked.at(-1)).toEqual({ when: null, what: "Outcome revoked — Skin changed" });
    expect(revoked.at(-2)?.what).toBe("Consultation outcome recorded — Suitable");
  });

  it("ends with how it finished: completed, or rejected or cancelled with the owner's reason", () => {
    expect(historyFor(anAdminAppointment({ status: "COMPLETED" })).at(-1)).toEqual({ when: null, what: "Completed" });
    expect(historyFor(anAdminAppointment({ status: "REJECTED", decisionReason: "Fully booked" })).at(-1)).toEqual({ when: null, what: "Rejected — Fully booked" });
    expect(historyFor(anAdminAppointment({ status: "CANCELLED", decisionReason: "Customer called" })).at(-1)).toEqual({ when: null, what: "Cancelled — Customer called" });
  });

  it("does not show a confirmed time for a request, a rejection or a cancellation, which hold none", () => {
    for (const status of ["REQUESTED", "REJECTED", "CANCELLED"] as const) {
      expect(historyFor(anAdminAppointment({ status })).some((item) => item.what.startsWith("Confirmed")), status).toBe(false);
    }
  });
});

describe("clockStamp and sentWhen", () => {
  it("write the hour of a log line with two digits, and leave a two-digit hour alone", () => {
    expect(clockStamp("2026-11-14T03:42:00Z")).toBe("09.12");
    expect(clockStamp("2026-11-08T08:42:00Z")).toBe("14.12");
    expect(clockStamp("2026-11-23T18:31:00Z")).toBe("00.01");
  });

  it("say when a request was sent, with the year and Colombo's clock", () => {
    expect(sentWhen("2026-11-14T03:42:00Z")).toBe("14 Nov 2026, 09.12");
  });
});
