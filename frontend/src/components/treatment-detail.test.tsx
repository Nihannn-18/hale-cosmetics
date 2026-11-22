import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { TreatmentDetail } from "@/components/treatment-detail";
import type { Service } from "@/lib/catalogue";
import type { GateView } from "@/lib/eligibility";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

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

// The treatment page (Public-v2-Booking, "Treatment detail"): a way back, the photograph, the name, how long and what it costs, the owner's
// description, and the consultation gate beside it. Nothing the owner has not written is invented: the board's "What happens on the day"
// and "Afterwards" are placeholders for words that do not exist, and are left out.
describe("TreatmentDetail", () => {
  it("has a way back to the treatments", () => {
    const html = view();

    expect(html).toMatch(/<a [^>]*href="\/treatments"[^>]*>[\s\S]*?Treatments</);
  });

  it("shows the name as the page's one heading, and the API's length and price in the mono face", () => {
    const html = view();

    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Hydra Facial<\/h1>/);
    expect(html).toMatch(/class="[^"]*font-ref[^"]*">60 min · Rs. 15,000</);
  });

  it("shows the owner's description, and nothing in its place when there is none", () => {
    expect(view()).toContain("A cleansing, extraction and hydration treatment for dull, congested skin.");
    expect(view({ ...HYDRA, description: null })).not.toContain("font-light leading-7");
  });

  it("shows a 4:5 photograph with its own alternative text", () => {
    const html = view();

    expect(html).toContain("aspect-[4/5]");
    expect(html).toMatch(/<img[^>]*alt="[^"]+"/);
  });

  it("does not show the board's placeholders for words the owner has not written", () => {
    const html = view();

    expect(html).not.toContain("What happens on the day");
    expect(html).not.toContain("Afterwards");
    expect(html).not.toMatch(/\[[A-Z ]+/);
  });

  it("puts the gate beside the words, in view as they scroll, and above them below 900 px of the page", () => {
    const html = view();

    expect(html).toContain("sticky top-[104px]");
    expect(html).toContain("@max-[900px]/page:static");
    expect(html).toContain("A consultation comes first");
  });

  it("draws the gate for whoever is looking: open for an eligible customer", () => {
    expect(view(HYDRA, { kind: "open" })).toContain("Your consultation is done");
    expect(view(HYDRA, { kind: "guest" })).toContain("Log in to see where you stand");
  });

  it("says that a consultation comes first no more than twice on the page", () => {
    expect((view().match(/consultation comes first/gi) ?? []).length).toBeLessThanOrEqual(2);
  });

  it("has no first-round tokens", () => {
    expect(view()).not.toMatch(/espresso|champagne|sand-panel|font-display|uppercase|tracking-\[0\.18em\]/);
  });
});
