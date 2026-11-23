import { describe, expect, it } from "vitest";

import { aCustomer, aCustomerRow } from "@/lib/customer-fixtures";
import {
  awaitingNote,
  bookingName,
  consultationChip,
  consultationEffect,
  consultationRecordLine,
  CUSTOMERS_PAGE_SIZE,
  customersHref,
  historyNote,
  parseCustomerId,
  parseCustomerSearch,
  peopleLine,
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

// The Consultation column and the customer's chip: the outcome the owner recorded, in the board's words and the status chip's tones
// (Admin-v2-Billing). The API has one more state than the board shows, an outcome that was revoked, so that has a word of its own.
describe("consultationChip", () => {
  it("says Suitable, in green, for a customer who may request a treatment", () => {
    expect(consultationChip({ eligible: true })).toEqual({ word: "Suitable", tone: "done" });
  });

  it("says Not suitable, in clay, when the last outcome was that", () => {
    expect(consultationChip({ eligible: false, reason: "NOT_SUITABLE" })).toEqual({ word: "Not suitable", tone: "stopped" });
  });

  it("says Follow-up needed, in amber, when a new consultation is needed", () => {
    expect(consultationChip({ eligible: false, reason: "FOLLOW_UP_NEEDED" })).toEqual({ word: "Follow-up needed", tone: "waiting" });
  });

  it("says Outcome revoked, in amber, when the owner took the outcome back", () => {
    expect(consultationChip({ eligible: false, reason: "REVOKED" })).toEqual({ word: "Outcome revoked", tone: "waiting" });
  });

  it("says None on record, in grey, when nothing is recorded or the API gives no reason", () => {
    expect(consultationChip({ eligible: false, reason: "NO_CONSULTATION" })).toEqual({ word: "None on record", tone: "neutral" });
    expect(consultationChip({ eligible: false })).toEqual({ word: "None on record", tone: "neutral" });
  });

  it("goes by eligibility first, whatever reason comes with it", () => {
    expect(consultationChip({ eligible: true, reason: "NOT_SUITABLE" })).toEqual({ word: "Suitable", tone: "done" });
  });
});

describe("consultationEffect", () => {
  it("says what each outcome does to the treatment pages (rule R1)", () => {
    expect(consultationEffect({ eligible: true })).toBe("The treatment pages are open for this customer, and they can request a treatment.");
    expect(consultationEffect({ eligible: false, reason: "NOT_SUITABLE" })).toBe("The treatment pages stay closed for this customer.");
    expect(consultationEffect({ eligible: false, reason: "FOLLOW_UP_NEEDED" })).toBe("A new consultation is needed before the treatment pages open.");
    expect(consultationEffect({ eligible: false, reason: "REVOKED" })).toBe(
      "The outcome was revoked, so the treatment pages stay closed until a new suitable outcome is recorded.",
    );
    expect(consultationEffect({ eligible: false, reason: "NO_CONSULTATION" })).toBe(
      "No outcome has been recorded yet, so the treatment pages stay closed for this customer.",
    );
    expect(consultationEffect({ eligible: false })).toBe("No outcome has been recorded yet, so the treatment pages stay closed for this customer.");
  });
});

// The line beside the chip, as the board writes it: "BKG-000031 · 14 Nov 2026".
describe("consultationRecordLine", () => {
  const record = (appointmentId: number, createdAt = "2026-10-28T09:00:00Z") => ({
    id: 5,
    appointmentId,
    customerId: 31,
    outcome: "SUITABLE" as const,
    revoked: false,
    createdAt,
  });
  const bookings = [
    { id: 17, refNo: "BKG-000017" },
    { id: 12, refNo: "BKG-000012" },
  ];

  it("is the consultation's reference and the day the outcome was recorded", () => {
    expect(consultationRecordLine({ customerId: 31, eligible: true, reason: null, decidingRecord: record(12) }, bookings)).toBe("BKG-000012 · 28 Oct 2026");
  });

  it("is the day alone when the consultation is not among the bookings sent (an older one)", () => {
    expect(consultationRecordLine({ customerId: 31, eligible: true, reason: null, decidingRecord: record(3) }, bookings)).toBe("28 Oct 2026");
  });

  it("goes by the date in Colombo, which is ahead of UTC", () => {
    expect(
      consultationRecordLine({ customerId: 31, eligible: true, reason: null, decidingRecord: record(12, "2026-10-28T20:00:00Z") }, bookings),
    ).toBe("BKG-000012 · 29 Oct 2026");
  });

  it("is nothing when no record decided it, rather than invent one", () => {
    expect(consultationRecordLine({ customerId: 31, eligible: false, reason: "NO_CONSULTATION" }, bookings)).toBeNull();
  });
});

describe("peopleLine", () => {
  it("counts the people in the directory", () => {
    expect(peopleLine(312, undefined)).toBe("312 people have ordered or asked for an appointment.");
    expect(peopleLine(1, undefined)).toBe("1 person has ordered or asked for an appointment.");
    expect(peopleLine(0, undefined)).toBe("0 people have ordered or asked for an appointment.");
  });

  it("counts those who match a search, and says what was searched for", () => {
    expect(peopleLine(4, "Nethmi")).toBe("4 people match \u201cNethmi\u201d.");
    expect(peopleLine(1, "077")).toBe("1 person matches \u201c077\u201d.");
  });
});

describe("awaitingNote", () => {
  it("counts the requests that wait for the owner's Confirm", () => {
    expect(awaitingNote([{ status: "REQUESTED" }, { status: "COMPLETED" }, { status: "REQUESTED" }], 3)).toBe("2 awaiting confirmation");
    expect(awaitingNote([{ status: "REQUESTED" }], 1)).toBe("1 awaiting confirmation");
  });

  it("says nothing when none wait", () => {
    expect(awaitingNote([{ status: "CONFIRMED" }, { status: "CANCELLED" }], 2)).toBeNull();
    expect(awaitingNote([], 0)).toBeNull();
  });

  it("says nothing when only the newest of many were sent, because the count could be short", () => {
    expect(awaitingNote([{ status: "REQUESTED" }], 55)).toBeNull();
  });

  it("counts again once every booking is in hand", () => {
    expect(awaitingNote([{ status: "REQUESTED" }, { status: "REQUESTED" }], 2)).toBe("2 awaiting confirmation");
  });
});

describe("historyNote", () => {
  it("says nothing when every one is shown", () => {
    expect(historyNote(3, 3, "orders")).toBeNull();
    expect(historyNote(0, 0, "orders")).toBeNull();
  });

  it("says how many are shown of how many when the newest are", () => {
    expect(historyNote(50, 55, "orders")).toBe("Showing the newest 50 of 55 orders.");
    expect(historyNote(50, 52, "appointments")).toBe("Showing the newest 50 of 52 appointments.");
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

describe("the fixtures", () => {
  it("are rows and customers the way the API sends them", () => {
    expect(aCustomerRow().eligibility).toEqual({ eligible: true });
    expect(aCustomer().orders).toHaveLength(3);
  });
});
