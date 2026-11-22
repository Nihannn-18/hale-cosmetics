import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { TreatmentList, TreatmentListSkeleton } from "@/components/treatment-list";
import type { Service } from "@/lib/catalogue";

const SERVICES: Service[] = [
  { id: 1, name: "Consultation", description: "A skin assessment with the practitioner.", price: "2500.00", durationMinutes: 30, kind: "CONSULTATION" },
  { id: 2, name: "Hydra Facial", description: "A cleansing, extraction and hydration treatment.", price: "15000.00", durationMinutes: 60, kind: "TREATMENT" },
  { id: 3, name: "Lip Blushing", description: null, price: "10000.00", durationMinutes: 90, kind: "TREATMENT" },
];

const view = (services: Service[] = SERVICES) => renderToStaticMarkup(<TreatmentList services={services} />);

// The treatments (Public-v2-Booking, "Treatments"): a card for each service the API sent.
describe("TreatmentList", () => {
  it("is a card for each service, two across and one on a narrow page, with the API's own length and price in the mono face", () => {
    const html = view();

    expect(html.match(/<article/g)).toHaveLength(3);
    expect(html).toContain("grid-cols-2 gap-7 @max-[900px]/page:grid-cols-1");
    expect(html).toContain("30 min · Rs. 2,500");
    expect(html).toContain("60 min · Rs. 15,000");
    expect(html).toMatch(/class="[^"]*font-ref[^"]*">90 min · Rs. 10,000</);
  });

  it("shows the service's own description, and leaves the line out when it has none", () => {
    const html = view();

    expect(html).toContain("A cleansing, extraction and hydration treatment.");
    expect(html.match(/<p class="mt-\[18px\]/g)).toHaveLength(2);
  });

  it("says what comes first with a chip: the consultation is open to anyone, a treatment needs a consultation first (rule R1)", () => {
    const html = view();

    expect(html.match(/>Open to you</g)).toHaveLength(1);
    expect(html.match(/>Consultation first</g)).toHaveLength(2);
    expect(html).toMatch(/bg-green-tint text-green[^"]*">Open to you</);
    expect(html).toMatch(/bg-paper-3 text-ink-2[^"]*">Consultation first</);
  });

  it("opens a treatment's own page, and the consultation's request form, from a button named for the service", () => {
    const html = view();

    expect(html).toMatch(/<a [^>]*aria-label="See this treatment: Hydra Facial"[^>]*href="\/treatments\/2"|<a [^>]*href="\/treatments\/2"[^>]*aria-label="See this treatment: Hydra Facial"/);
    expect(html).toMatch(/aria-label="See this treatment: Consultation"[^>]*>See this treatment</);
    expect(html).toContain('href="/consultation"');
    expect(html).not.toContain('href="/treatments/1"');
  });

  it("says the consultation is the one that needs nothing else, and no other card does", () => {
    const html = view();

    expect(html.match(/This is the one you can book without anything else\./g)).toHaveLength(1);
  });

  it("has no first-round tokens or capitals", () => {
    expect(view()).not.toMatch(/espresso|champagne|hairline|font-display|uppercase|tracking-/);
  });
});

describe("TreatmentListSkeleton", () => {
  it("is four cards in the grid's shape, and tells a screen reader that the treatments are loading", () => {
    const html = renderToStaticMarkup(<TreatmentListSkeleton />);

    expect(html).toContain('aria-label="Loading the treatments"');
    expect(html).toContain('role="status"');
    expect(html.match(/rounded-card border border-line-1 p-7/g)).toHaveLength(4);
    expect(html).toContain("grid-cols-2");
  });
});
