import { describe, expect, it } from "vitest";

import { formatDuration, serviceGate } from "@/lib/services";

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
