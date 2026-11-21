import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { EligibilityChip } from "@/components/eligibility-chip";

const chip = (props: Partial<Parameters<typeof EligibilityChip>[0]> = {}) =>
  renderToStaticMarkup(<EligibilityChip text="Eligible" tone="good" {...props} />);

// The Consultation chip of the Customers screens: outlined and quiet, green for Eligible, gold for Consultation needed, clay for
// Not suitable, in the same colours as the design's other chips.
describe("EligibilityChip", () => {
  it("says what it is given", () => {
    expect(chip({ text: "Consultation needed", tone: "pending" })).toContain(">Consultation needed<");
  });

  it("draws good news green, tinted as the design has it", () => {
    expect(chip({ tone: "good" })).toMatch(/border-forest-500\/40 bg-forest-500\/8 text-forest-700/);
  });

  it("draws a customer who needs a consultation with a gold outline and no fill", () => {
    const html = chip({ tone: "pending" });

    expect(html).toContain("border-champagne-500");
    expect(html).toContain("text-champagne-900");
    expect(html).not.toContain("bg-forest");
    expect(html).not.toContain("bg-clay");
  });

  it("draws bad news clay", () => {
    expect(chip({ tone: "bad" })).toMatch(/border-clay-500\/40 bg-clay-500\/7 text-clay-700/);
  });

  it("is the list's chip by default: 24px high, rounded, small capitals", () => {
    const html = chip();

    expect(html).toContain("h-6");
    expect(html).toContain("rounded-[12px]");
    expect(html).toContain("text-[10px]");
    expect(html).toContain("uppercase");
  });

  it("is the detail's longer line when asked: 30px high, with the design's 11px words", () => {
    const html = chip({ size: "line", text: "Eligible — consultation 28 Oct 2026, suitable" });

    expect(html).toContain("min-h-[30px]");
    expect(html).toContain("rounded-[15px]");
    expect(html).toContain("text-[11px]");
    expect(html).toContain(">Eligible — consultation 28 Oct 2026, suitable<");
  });
});
