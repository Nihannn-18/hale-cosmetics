import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { TreatmentList } from "@/components/treatment-list";
import type { Service } from "@/lib/catalogue";

const SERVICES: Service[] = [
  { id: 1, name: "Consultation", description: "A skin assessment.", price: "2500.00", durationMinutes: 30, kind: "CONSULTATION" },
  { id: 2, name: "Hydra Facial", description: "A hydration treatment.", price: "15000.00", durationMinutes: 60, kind: "TREATMENT" },
  { id: 3, name: "Lip Blushing", description: null, price: "10000.00", durationMinutes: 90, kind: "TREATMENT" },
];

const list = () => renderToStaticMarkup(<TreatmentList services={SERVICES} />);

// The Treatments design: a row for each service with its name, how long, what it is, the price and what comes first. Each row
// opens that service. A treatment opens its own page, where the consultation gate is; the consultation opens the request form.
describe("TreatmentList", () => {
  it("shows every service with its duration, its description and the price the API sent", () => {
    const html = list();

    for (const text of ["Consultation", "Hydra Facial", "Lip Blushing", "30 min", "60 min", "90 min", "A hydration treatment.", "Rs. 2,500", "Rs. 15,000", "Rs. 10,000"]) {
      expect(html, text).toContain(text);
    }
  });

  it("says a treatment needs a consultation first and the consultation has no gate, in gold for the locked ones", () => {
    const html = list();

    expect(html.match(/Consultation first/g)).toHaveLength(2);
    expect(html.match(/No gate/g)).toHaveLength(1);
    expect(html.match(/text-champagne-900[^>]*>Consultation first/g)).toHaveLength(2);
    expect(html).toMatch(/text-espresso-900\/45[^>]*>No gate/);
    expect(html).not.toMatch(/text-champagne-900[^>]*>No gate/);
  });

  it("opens a treatment's own page from its row", () => {
    const html = list();

    expect(html).toContain('href="/treatments/2"');
    expect(html).toContain('href="/treatments/3"');
  });

  it("opens the consultation request form from the consultation's row, not a page of its own", () => {
    const html = list();

    expect(html).toContain('href="/consultation"');
    expect(html).not.toContain('href="/treatments/1"');
  });

  it("copes with a service that has no description", () => {
    expect(list()).toContain("Lip Blushing");
  });
});
