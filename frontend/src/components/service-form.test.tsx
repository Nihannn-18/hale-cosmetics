import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ServiceForm } from "@/components/service-form";
import { aService } from "@/lib/catalogue-fixtures";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
}));

const form = (service?: Parameters<typeof aService>[0]) => renderToStaticMarkup(<ServiceForm service={service ? aService(service) : undefined} />);

// The owner's service form (Admin-v2-Catalogue): what it is on the left, the gate and whether the site offers it on the right.
describe("ServiceForm, the page", () => {
  it("has a way back to the list", () => {
    expect(form()).toMatch(/<a [^>]*href="\/admin\/services"[^>]*><svg[^>]*aria-hidden="true"[^>]*><path[^>]*><\/path><\/svg>Services<\/a>/);
  });

  it("titles a new service A new service with an h2, never a second h1, and an existing one by its name", () => {
    expect(form()).toMatch(/<h2 [^>]*>A new service<\/h2>/);
    expect(form()).not.toContain("<h1");
    expect(form({ name: "Hydra Facial" })).toMatch(/<h2 [^>]*>Hydra Facial<\/h2>/);
  });

  it("has the three cards in the board's order, each titled with an h3", () => {
    const html = form();
    const titles = ["What it is", "The gate", "On the site"].map((title) => html.indexOf(`<h3 class="text-[15px] font-semibold">${title}</h3>`));

    expect(titles.every((position) => position > -1)).toBe(true);
    expect([...titles].sort((a, b) => a - b)).toEqual(titles);
  });
});

describe("ServiceForm, What it is", () => {
  it("asks for the name, the minutes, the price and what the treatment is, in boxed 42 px fields", () => {
    const html = form();

    for (const label of ["Name", "Duration (minutes)", "Price (Rs.)", "What this treatment is"]) expect(html, label).toContain(`>${label}</label>`);
    expect(html).toContain('placeholder="Two or three plain sentences. No result, no promise, no medical claim."');
    expect(html).toContain("h-[42px]");
  });

  it("says what the duration and the price are used for, as the board does", () => {
    const html = form();

    expect(html).toContain("The calendar blocks this much time, and the clash check uses it.");
    expect(html).toContain("Shown on the treatment page so people can plan.");
  });

  it("draws no What happens on the day or Afterwards: a service has no such fields", () => {
    const html = form();

    expect(html).not.toContain("What happens on the day");
    expect(html).not.toContain("Afterwards");
  });

  it("opens an existing service with its values", () => {
    const html = form({ name: "Hydra Facial", durationMinutes: 60, price: "15000.00", description: "A deep cleansing facial." });

    expect(html).toContain('value="Hydra Facial"');
    expect(html).toContain('value="60"');
    expect(html).toContain('value="15000.00"');
    expect(html).toContain(">A deep cleansing facial.</textarea>");
  });
});

describe("ServiceForm, the gate", () => {
  it("is a choice of kind, not a switch: a consultation comes first for every treatment (R1) and for no consultation", () => {
    const html = form();

    expect(html).toContain(">Kind</label>");
    expect(html).toContain(">Treatment<");
    expect(html).toContain(">Consultation<");
    expect(html).toContain("A consultation has no gate. A treatment needs a suitable consultation first.");
    expect(html).not.toContain('aria-label="A consultation comes first"');
  });

  it("says, for a treatment, what the page does and that the owner's recorded outcome decides, in a grey box", () => {
    const html = form({ kind: "TREATMENT" });

    expect(html).toMatch(/<div class="[^"]*bg-paper-3[^"]*">The treatment page shows the gate box\. Only a customer whose consultation you recorded as suitable sees the request button turned on\.<\/div>/);
  });

  it("says, for the consultation, that anyone can request it, in an amber box", () => {
    const html = form({ kind: "CONSULTATION" });

    expect(html).toMatch(/<div class="[^"]*bg-amber-tint[^"]*">Anyone can request this one straight away\. The consultation itself is the service that has no gate\.<\/div>/);
    expect(html).not.toContain("shows the gate box");
  });
});

describe("ServiceForm, On the site", () => {
  it("has one switch, on for a new service, named for the kind and saying what off does", () => {
    const html = form();

    expect(html.match(/role="switch" aria-checked="true"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Offer this treatment"');
    expect(html).toContain("Off shows the withdrawn state on its page.");
  });

  it("is off for a withdrawn service, and names the consultation as a consultation", () => {
    expect(form({ active: false })).toMatch(/role="switch" aria-checked="false"/);
    expect(form({ kind: "CONSULTATION" })).toContain('aria-label="Offer this consultation"');
  });
});

describe("ServiceForm, the buttons", () => {
  it("says Add the service for a new one and Save changes for an existing one, both beside Cancel", () => {
    const fresh = form();
    const existing = form({ id: 7 });

    expect(fresh).toMatch(/<button [^>]*type="submit"[^>]*>Add the service<\/button>/);
    expect(existing).toMatch(/<button [^>]*type="submit"[^>]*>Save changes<\/button>/);
    for (const html of [fresh, existing]) expect(html).toMatch(/<a [^>]*href="\/admin\/services"[^>]*>Cancel<\/a>/);
  });

  it("shows no problem until the API or the form has one", () => {
    expect(form()).not.toContain('role="alert"');
  });
});
