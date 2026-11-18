import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { TreatmentDetail } from "@/components/treatment-detail";
import type { Service } from "@/lib/catalogue";
import type { GateView } from "@/lib/eligibility";

const HYDRA: Service = {
  id: 2,
  name: "Hydra Facial",
  description: "A cleansing, extraction and hydration treatment for dull, congested skin.",
  price: "15000.00",
  durationMinutes: 60,
  kind: "TREATMENT",
};

const view = (service: Service = HYDRA, gate: GateView = { kind: "locked", reason: "NO_CONSULTATION" }) =>
  renderToStaticMarkup(<TreatmentDetail service={service} gate={gate} />);

// The Treatment detail design: a way back, a picture, the name, the price and how long it takes, a few blocks of words, and the
// consultation gate. Nothing the owner has not written is invented: the design's "who it suits" is a placeholder and is left out.
describe("TreatmentDetail", () => {
  it("has a way back to all treatments", () => {
    const html = view();

    expect(html).toContain("← All treatments");
    expect(html).toContain('href="/treatments"');
  });

  it("shows the name, the price the API sent and how long it takes", () => {
    const html = view();

    expect(html).toContain("Hydra Facial");
    expect(html).toContain("Rs. 15,000");
    expect(html).toContain("60 min");
    expect(html).toContain("<h1");
  });

  it("shows the owner's description under 'What it is'", () => {
    const html = view();

    expect(html).toContain("What it is");
    expect(html).toContain("A cleansing, extraction and hydration treatment for dull, congested skin.");
  });

  it("leaves 'What it is' out when there is no description", () => {
    expect(view({ ...HYDRA, description: null })).not.toContain("What it is");
  });

  it("says what happens next, as the design does, without a promise about payment", () => {
    const html = view();

    expect(html).toContain("What happens next");
    expect(html).toContain("You request a time. We check the diary and confirm by phone.");
    expect(html).not.toMatch(/payment|clinic/i);
  });

  it("leaves out the design's placeholder text: who it suits, and the picture's caption", () => {
    const html = view();

    expect(html).not.toContain("Who it suits");
    expect(html).not.toMatch(/placeholder|pregnan/i);
    expect(html).toContain("sand-panel");
  });

  it("shows the gate it was given, locked or open", () => {
    expect(view(HYDRA, { kind: "locked", reason: "NO_CONSULTATION" })).toContain("A consultation comes first");
    expect(view(HYDRA, { kind: "open", decidedAt: "2026-10-28T09:30:00Z" })).toContain("You are eligible for this treatment");
    expect(view(HYDRA, { kind: "open" })).toContain('href="/treatments/2/request"');
  });
});
