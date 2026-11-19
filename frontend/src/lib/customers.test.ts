import { describe, expect, it } from "vitest";

import { aCustomer, aCustomerRow } from "@/lib/customer-fixtures";
import {
  bookingName,
  bookingWhen,
  consultationChip,
  CUSTOMERS_PAGE_SIZE,
  customersHref,
  eligibilityLine,
  historyNote,
  parseCustomerId,
  parseCustomerSearch,
} from "@/lib/customers";

describe("CUSTOMERS_PAGE_SIZE", () => {
  it("is 20, like the other lists", () => {
    expect(CUSTOMERS_PAGE_SIZE).toBe(20);
  });
});

// The search is the invoice search's: the same trimming and the same limit.
describe("parseCustomerSearch", () => {
  it("is what was typed, trimmed, or nothing", () => {
    expect(parseCustomerSearch("  Nethmi ")).toBe("Nethmi");
    for (const value of [undefined, "", "   ", []]) expect(parseCustomerSearch(value), String(value)).toBeUndefined();
  });

  it("takes the first when the address repeats it, and stops at 100 characters", () => {
    expect(parseCustomerSearch(["a", "b"])).toBe("a");
    expect(parseCustomerSearch("x".repeat(250))).toBe("x".repeat(100));
  });
});

describe("customersHref", () => {
  it("is the plain list with nothing chosen", () => {
    expect(customersHref({})).toBe("/admin/customers");
  });

  it("carries the search and the page, and leaves the first page unwritten", () => {
    expect(customersHref({ q: "Nethmi" })).toBe("/admin/customers?q=Nethmi");
    expect(customersHref({ page: 1 })).toBe("/admin/customers");
    expect(customersHref({ page: 3 })).toBe("/admin/customers?page=3");
    expect(customersHref({ q: "Nethmi Perera", page: 2 })).toBe("/admin/customers?q=Nethmi+Perera&page=2");
  });

  it("writes what was typed so that it reads back the same", () => {
    expect(new URLSearchParams(customersHref({ q: "a b&c=d%e" }).split("?")[1]).get("q")).toBe("a b&c=d%e");
  });

  it("leaves out an empty search", () => {
    expect(customersHref({ q: "" })).toBe("/admin/customers");
  });
});

describe("parseCustomerId", () => {
  it("reads a plain number", () => {
    expect(parseCustomerId("31")).toBe(31);
    expect(parseCustomerId("123456789012345")).toBe(123456789012345);
  });

  it.each(["0", "031", "-1", "+1", "1.5", "1e3", "", " 31", "abc", "1234567890123456"])("is not a customer: %j", (text) => {
    expect(parseCustomerId(text)).toBeNull();
  });
});

// The Consultation column: the design's two chips, Eligible (green) and Consultation needed (gold). The API has one more state that
// is not "needed", a consultation that found the customer not suitable, so that has a word of its own.
describe("consultationChip", () => {
  it("says Eligible, in green, for a customer who may request a treatment", () => {
    expect(consultationChip({ eligible: true })).toEqual({ word: "Eligible", tone: "good" });
  });

  it("says Consultation needed, in gold, when none is recorded, a follow-up is needed or the outcome was revoked", () => {
    for (const reason of ["NO_CONSULTATION", "FOLLOW_UP_NEEDED", "REVOKED"] as const) {
      expect(consultationChip({ eligible: false, reason }), reason).toEqual({ word: "Consultation needed", tone: "pending" });
    }
  });

  it("says Not suitable, in clay, when the last outcome was that", () => {
    expect(consultationChip({ eligible: false, reason: "NOT_SUITABLE" })).toEqual({ word: "Not suitable", tone: "bad" });
  });

  it("is Consultation needed when the API says no and gives no reason", () => {
    expect(consultationChip({ eligible: false })).toEqual({ word: "Consultation needed", tone: "pending" });
  });
});

// The detail's line, as the design writes it: "Eligible — consultation 28 Oct 2026, suitable".
describe("eligibilityLine", () => {
  const record = (outcome: "SUITABLE" | "NOT_SUITABLE" | "FOLLOW_UP", revoked = false) => ({
    id: 5,
    appointmentId: 12,
    customerId: 31,
    outcome,
    revoked,
    createdAt: "2026-10-28T09:00:00Z",
  });

  it("says Eligible with the consultation's date and its outcome", () => {
    expect(eligibilityLine({ customerId: 31, eligible: true, reason: null, decidingRecord: record("SUITABLE") })).toBe(
      "Eligible — consultation 28 Oct 2026, suitable",
    );
  });

  it("says when the last outcome was not suitable", () => {
    expect(eligibilityLine({ customerId: 31, eligible: false, reason: "NOT_SUITABLE", decidingRecord: record("NOT_SUITABLE") })).toBe(
      "Not suitable — consultation 28 Oct 2026",
    );
  });

  it("says when a follow-up is needed", () => {
    expect(eligibilityLine({ customerId: 31, eligible: false, reason: "FOLLOW_UP_NEEDED", decidingRecord: record("FOLLOW_UP") })).toBe(
      "Consultation needed — follow-up after 28 Oct 2026",
    );
  });

  it("says when the outcome was revoked", () => {
    expect(eligibilityLine({ customerId: 31, eligible: false, reason: "REVOKED", decidingRecord: record("SUITABLE", true) })).toBe(
      "Consultation needed — the outcome of 28 Oct 2026 was revoked",
    );
  });

  it("says when there has been no consultation", () => {
    expect(eligibilityLine({ customerId: 31, eligible: false, reason: "NO_CONSULTATION" })).toBe("Consultation needed — none recorded yet");
  });

  it("goes by the date in Colombo, which is ahead of UTC", () => {
    const late = { ...record("SUITABLE"), createdAt: "2026-10-28T20:00:00Z" };

    expect(eligibilityLine({ customerId: 31, eligible: true, reason: null, decidingRecord: late })).toContain("29 Oct 2026");
  });

  it("leaves the date out rather than invent one when the record is missing", () => {
    expect(eligibilityLine({ customerId: 31, eligible: true, reason: null })).toBe("Eligible");
    expect(eligibilityLine({ customerId: 31, eligible: false, reason: "NOT_SUITABLE" })).toBe("Not suitable");
  });
});

describe("historyNote", () => {
  it("says nothing when every one is shown", () => {
    expect(historyNote(3, 3, "orders")).toBeNull();
    expect(historyNote(0, 0, "orders")).toBeNull();
  });

  it("says how many are shown of how many when the newest are", () => {
    expect(historyNote(50, 55, "orders")).toBe("Showing the newest 50 of 55 orders.");
    expect(historyNote(50, 52, "bookings")).toBe("Showing the newest 50 of 52 bookings.");
  });
});

describe("bookingName", () => {
  it("is the service's name", () => {
    expect(bookingName({ type: "TREATMENT", serviceName: "Hydra Facial" })).toBe("Hydra Facial");
  });

  it("is Consultation or Treatment when there is no service", () => {
    expect(bookingName({ type: "CONSULTATION" })).toBe("Consultation");
    expect(bookingName({ type: "TREATMENT" })).toBe("Treatment");
  });
});

describe("bookingWhen", () => {
  it("is the day the appointment is for, as the design writes it", () => {
    const customer = aCustomer();

    expect(bookingWhen(customer.appointments[0])).toBe("14 Nov");
  });

  it("is the confirmed day once there is one", () => {
    expect(bookingWhen({ requestedStart: "2026-10-28T05:00:00Z", confirmedStart: "2026-10-29T05:30:00Z" })).toBe("29 Oct");
  });
});

describe("the fixtures", () => {
  it("are rows and customers the way the API sends them", () => {
    expect(aCustomerRow().eligibility).toEqual({ eligible: true });
    expect(aCustomer().orders).toHaveLength(3);
  });
});
