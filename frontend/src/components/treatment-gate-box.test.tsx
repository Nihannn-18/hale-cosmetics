import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { TreatmentGateBox } from "@/components/treatment-gate-box";
import { business } from "@/lib/business";
import type { GateView } from "@/lib/eligibility";

const box = (gate: GateView, serviceId = 2) => renderToStaticMarkup(<TreatmentGateBox gate={gate} serviceId={serviceId} />);

// The consultation gate (rule R1) as the design draws it: a gold-bordered box that says a consultation comes first, and a green
// one for a customer who may request the treatment. The API decides which; this only shows it.
describe("TreatmentGateBox, locked", () => {
  it("says a consultation comes first and offers to request one, as the design's locked state does", () => {
    const html = box({ kind: "locked", reason: "NO_CONSULTATION" });

    expect(html).toContain("A consultation comes first");
    expect(html).toContain("We need to see your skin before booking this treatment.");
    expect(html).toContain("Request a consultation");
    expect(html).toContain('href="/consultation"');
    expect(html).toContain("border-champagne-100");
    expect(html).toContain("bg-sand-75");
  });

  it("does not repeat what the owner has not confirmed: the cost taken off the first treatment, or a duration", () => {
    const html = box({ kind: "locked", reason: "NO_CONSULTATION" });

    expect(html).not.toMatch(/taken off|first treatment|30 minutes/i);
  });

  it("says another consultation is needed after a follow up", () => {
    const html = box({ kind: "locked", reason: "FOLLOW_UP_NEEDED" });

    expect(html).toContain("Another consultation comes first");
    expect(html).toContain("After your last consultation we need to see you again before booking this treatment.");
    expect(html).toContain('href="/consultation"');
  });

  it("says a new consultation is needed when the owner has withdrawn the last outcome", () => {
    const html = box({ kind: "locked", reason: "REVOKED" });

    expect(html).toContain("A new consultation comes first");
    expect(html).toContain('href="/consultation"');
  });

  it("does not offer a consultation to a customer it was found not suitable for, and gives the phone to talk it through", () => {
    const html = box({ kind: "locked", reason: "NOT_SUITABLE" });

    expect(html).toContain("This treatment is not available to you");
    expect(html).toContain("After your consultation this treatment was not found suitable. Please contact us to talk it through.");
    expect(html).not.toContain("Request a consultation");
    expect(html).not.toContain('href="/consultation"');
    expect(html).toContain(`href="tel:${business.phone}"`);
    expect(html).toContain(`Call us on ${business.phone}`);
  });

  it("does not ask a logged-in customer to log in: only a guest is", () => {
    for (const reason of ["NO_CONSULTATION", "NOT_SUITABLE", "FOLLOW_UP_NEEDED", "REVOKED"] as const) {
      expect(box({ kind: "locked", reason }), reason).not.toContain("Already had your consultation?");
      expect(box({ kind: "locked", reason }), reason).not.toContain("/account/login");
    }
  });

  it("never offers the treatment request while locked", () => {
    for (const reason of ["NO_CONSULTATION", "NOT_SUITABLE", "FOLLOW_UP_NEEDED", "REVOKED"] as const) {
      expect(box({ kind: "locked", reason }), reason).not.toContain("Request this treatment");
      expect(box({ kind: "locked", reason }), reason).not.toContain("/request");
    }
  });
});

describe("TreatmentGateBox, a guest", () => {
  it("is locked like a customer with no consultation, and points a returning customer to log in, back to this treatment", () => {
    const html = box({ kind: "guest" }, 7);

    expect(html).toContain("A consultation comes first");
    expect(html).toContain("Request a consultation");
    expect(html).toContain("Already had your consultation?");
    expect(html).toContain(`href="/account/login?next=%2Ftreatments%2F7"`);
    expect(html).not.toContain("Request this treatment");
  });
});

describe("TreatmentGateBox, open", () => {
  it("says the customer is eligible, with the day the owner recorded the outcome, and offers the request", () => {
    const html = box({ kind: "open", decidedAt: "2026-10-28T09:30:00Z" }, 7);

    expect(html).toContain("You are eligible for this treatment");
    expect(html).toContain("Consultation completed 28 Oct 2026 — outcome: suitable. Choose a date and time and we will confirm it.");
    expect(html).toContain("Request this treatment");
    expect(html).toContain('href="/treatments/7/request"');
    expect(html).toContain("text-forest-700");
    expect(html).toContain("border-forest-500/40");
    expect(html).not.toContain("A consultation comes first");
  });

  it("still reads well when the API sent no date", () => {
    const html = box({ kind: "open" });

    expect(html).toContain("Your consultation found this treatment suitable. Choose a date and time and we will confirm it.");
    expect(html).not.toContain("Consultation completed");
  });

  it("does not say the treatment is booked: it is only a request until the owner confirms", () => {
    expect(box({ kind: "open", decidedAt: "2026-10-28T09:30:00Z" })).not.toMatch(/\bbooked\b|confirmed for/i);
  });
});

describe("TreatmentGateBox, unknown", () => {
  it("says it could not check, and shows neither the locked nor the open gate", () => {
    const html = box({ kind: "unknown" });

    expect(html).toContain("We could not check your consultation");
    expect(html).toContain("Check your connection and try again.");
    expect(html).not.toContain("A consultation comes first");
    expect(html).not.toContain("You are eligible");
    expect(html).not.toContain("Request this treatment");
  });
});
