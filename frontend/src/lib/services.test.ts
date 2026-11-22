import { describe, expect, it } from "vitest";

import { countWord, formatDuration, serviceGate, treatmentsLead } from "@/lib/services";

describe("formatDuration", () => {
  it.each([
    [30, "30 min"],
    [60, "60 min"],
    [90, "90 min"],
  ])("shows %i minutes as %s", (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text);
  });
});

// Rule R1 is enforced by the API. This label only tells the customer what to expect.
describe("serviceGate", () => {
  it("says a treatment needs a consultation first", () => {
    expect(serviceGate("TREATMENT")).toEqual({ label: "Consultation first", locked: true });
  });

  it("says the consultation itself has no gate", () => {
    expect(serviceGate("CONSULTATION")).toEqual({ label: "No gate", locked: false });
  });
});

describe("countWord", () => {
  it("says a small count in words", () => {
    expect(countWord(1)).toBe("One");
    expect(countWord(4)).toBe("Four");
    expect(countWord(10)).toBe("Ten");
  });

  it("gives the digits past ten, and for something that is not a count", () => {
    expect(countWord(11)).toBe("11");
    expect(countWord(2.5)).toBe("2.5");
    expect(countWord(-1)).toBe("-1");
  });
});

describe("treatmentsLead", () => {
  it("counts what the API sent and says a consultation comes first", () => {
    expect(treatmentsLead(4)).toBe(
      "Four treatments, by appointment. Every one of them starts the same way: a consultation comes first, so we can see your skin before we book anything.",
    );
    expect(treatmentsLead(1)).toContain("One treatment, by appointment.");
  });

  it("does not count when there is nothing to count", () => {
    expect(treatmentsLead(0)).toBe(
      "Treatments, by appointment. Every one of them starts the same way: a consultation comes first, so we can see your skin before we book anything.",
    );
  });
});

