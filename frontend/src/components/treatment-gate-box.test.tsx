import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { TreatmentGateBox } from "@/components/treatment-gate-box";
import { business } from "@/lib/business";
import type { GateView } from "@/lib/eligibility";

// "Try again" uses the router, and there is none outside Next.js.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

const box = (gate: GateView, serviceId = 2) => renderToStaticMarkup(<TreatmentGateBox gate={gate} serviceId={serviceId} />);
const LOCKED_REQUEST = /<button[^>]*disabled=""[^>]*aria-disabled="true"[^>]*>Request this treatment</;

// The consultation gate (rule R1) in the board's states (Public-v2-Booking, "Treatment detail"). The API decides which; this only shows it.
// The request button is on only when the API says the customer is eligible, and is grey, saying so, in every other state.
describe("TreatmentGateBox, open", () => {
  const html = box({ kind: "open", decidedAt: "2026-11-14T04:30:00Z" });

  it("says the consultation is done, with the day it was, in a green box with a tick", () => {
    expect(html).toContain("Your consultation is done");
    expect(html).toContain("We saw you on 14 November 2026 and marked this treatment suitable for your skin. You can request it whenever you like.");
    expect(html).toContain("Consultation · 14 November 2026");
    expect(html).toContain("bg-green-tint");
    expect(html).toContain("border-green/20");
    expect(html).toContain("M5 12.5 10 17.5 19 7");
  });

  it("turns the request button on, as the primary pill that goes to the request page, and says requesting is not booking", () => {
    expect(html).toMatch(/<a [^>]*href="\/treatments\/2\/request"[^>]*>Request this treatment<span data-badge/);
    expect(html).not.toMatch(LOCKED_REQUEST);
    expect(html).toContain("Requesting it is not booking it. We still call you back to agree a time.");
  });

  it("leaves the day out when the API did not say when", () => {
    const undated = box({ kind: "open" });

    expect(undated).toContain("We marked this treatment suitable for your skin.");
    expect(undated).not.toContain("Consultation ·");
    expect(undated).not.toContain("We saw you on");
  });
});

describe("TreatmentGateBox, locked", () => {
  it("says a consultation comes first, holds the request button, and offers to request one (no consultation on record)", () => {
    const html = box({ kind: "locked", reason: "NO_CONSULTATION" });

    expect(html).toContain("A consultation comes first");
    expect(html).toContain("We have no consultation on record for you.");
    expect(html).toMatch(LOCKED_REQUEST);
    expect(html).toMatch(/<a [^>]*href="\/consultation"[^>]*>Request a consultation</);
    expect(html).toContain("The button above turns on once a consultation has been done and this treatment marked suitable.");
    expect(html).toContain("bg-paper-3");
    expect(html).not.toContain('href="/treatments/2/request"');
  });

  it("does not repeat what the owner has not confirmed: a duration or a cost for the consultation", () => {
    expect(box({ kind: "locked", reason: "NO_CONSULTATION" })).not.toMatch(/thirty|30 min|Rs\./i);
  });

  it("says we need to see the customer again after a follow-up, in amber, and that nothing is wrong", () => {
    const html = box({ kind: "locked", reason: "FOLLOW_UP_NEEDED" });

    expect(html).toContain("We need to see you again");
    expect(html).toContain("Your consultation ended with a follow-up. Book that, and if all is well this treatment opens up.");
    expect(html).toContain("bg-amber-tint");
    expect(html).toContain("Nothing is wrong. It only means we wanted another look before going ahead.");
    expect(html).toMatch(/<a [^>]*href="\/consultation"/);
    expect(html).toMatch(LOCKED_REQUEST);
  });

  it("says a new consultation is needed when the owner has withdrawn the last outcome", () => {
    const html = box({ kind: "locked", reason: "REVOKED" });

    expect(html).toContain("A new consultation comes first");
    expect(html).toContain("Your last consultation no longer counts. We need a new one before booking this treatment.");
    expect(html).toMatch(/<a [^>]*href="\/consultation"/);
    expect(html).toMatch(LOCKED_REQUEST);
  });

  it("says plainly that it is not for the customer's skin, in clay, and offers the other treatments and WhatsApp, not another consultation", () => {
    const html = box({ kind: "locked", reason: "NOT_SUITABLE" });

    expect(html).toContain("This one is not for your skin");
    expect(html).toContain("At your consultation we marked this treatment as not suitable for you.");
    expect(html).toContain("bg-clay-tint");
    expect(html).toContain("M6 6 18 18");
    expect(html).toMatch(/<a [^>]*href="\/treatments"[^>]*>See the other treatments</);
    expect(html).toMatch(new RegExp(`<a [^>]*href="${business.whatsappUrl.replace(/[.?]/g, "\\$&")}"[^>]*>[\\s\\S]*Ask on WhatsApp`));
    expect(html).not.toContain("Request a consultation");
    expect(html).toContain("If something has changed since then, tell us and we will look again.");
    expect(html).toMatch(LOCKED_REQUEST);
  });
});

describe("TreatmentGateBox, not logged in", () => {
  const html = box({ kind: "guest" });

  it("asks the customer to log in, and says why, and that a consultation needs no account", () => {
    expect(html).toContain("Log in to see where you stand");
    expect(html).toContain("Whether this treatment is open to you depends on your own consultation");
    expect(html).toContain("A consultation does not need an account. A treatment request does.");
    expect(html).toMatch(LOCKED_REQUEST);
  });

  it("offers Log in and Create an account, each bringing the customer back to this treatment", () => {
    expect(html).toMatch(/<a [^>]*href="\/account\/login\?next=%2Ftreatments%2F2"[^>]*>Log in</);
    expect(html).toMatch(/<a [^>]*href="\/account\/register\?next=%2Ftreatments%2F2"[^>]*>Create an account</);
  });
});

describe("TreatmentGateBox, could not check", () => {
  const html = box({ kind: "unknown" });

  it("says it could not read the record, in clay, and holds the button rather than letting something be requested that may be undone", () => {
    expect(html).toContain("We could not check your consultation");
    expect(html).toContain("The button stays off while we cannot read your record.");
    expect(html).toContain("bg-clay-tint");
    expect(html).toMatch(LOCKED_REQUEST);
    expect(html).not.toContain("Request a consultation");
  });

  it("offers Try again, and says the fault is ours", () => {
    expect(html).toContain("Try again");
    expect(html).toContain("This one is our end, not yours.");
  });
});

describe("TreatmentGateBox, in every state", () => {
  const states: GateView[] = [
    { kind: "open" },
    { kind: "locked", reason: "NO_CONSULTATION" },
    { kind: "locked", reason: "FOLLOW_UP_NEEDED" },
    { kind: "locked", reason: "REVOKED" },
    { kind: "locked", reason: "NOT_SUITABLE" },
    { kind: "guest" },
    { kind: "unknown" },
  ];

  it.each(states.map((gate) => [gate.kind === "locked" ? `locked ${gate.reason}` : gate.kind, gate] as const))("%s has a title, a 36 px icon and no first-round tokens", (_name, gate) => {
    const html = box(gate);

    expect(html).toMatch(/<h2 class="text-\[19px\] font-semibold leading-\[27px\][^"]*">/);
    expect(html).toContain("size-9");
    expect(html).not.toMatch(/champagne|sand-|forest|espresso|font-display|uppercase/);
  });

  it("says that a consultation comes first no more than once in the box", () => {
    for (const gate of states) expect((box(gate).match(/consultation comes first/gi) ?? []).length, JSON.stringify(gate)).toBeLessThanOrEqual(1);
  });
});
