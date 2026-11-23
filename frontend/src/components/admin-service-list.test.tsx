import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminServiceList } from "@/components/admin-service-list";
import type { ServiceShow } from "@/lib/admin-catalogue";
import { aService } from "@/lib/catalogue-fixtures";

const services = [
  aService({ id: 1, name: "Consultation", durationMinutes: 30, price: "2500.00", kind: "CONSULTATION" }),
  aService({ id: 2, name: "Hydra Facial", durationMinutes: 60, price: "15000.00" }),
  aService({ id: 3, name: "Facials", durationMinutes: 45, price: "7500.00" }),
  aService({ id: 4, name: "Lip Blushing", durationMinutes: 90, price: "10000.00", active: false }),
];

type Props = Parameters<typeof AdminServiceList>[0];
const list = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<AdminServiceList services={services} show={undefined} {...overrides} />);

// The Services list of the dashboard (Admin-v2-Catalogue): three filter pills with counts, Add a service, then a card with the shared table.
describe("AdminServiceList, the pills", () => {
  it("has the board's three pills as the one filter pill, each a link to its own view, with the counts", () => {
    const html = list();

    expect(html).toMatch(/<a [^>]*href="\/admin\/services"[^>]*>All<span class="font-medium opacity-60">4<\/span>/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/services\?show=live"[^>]*>Offered<span class="font-medium text-ink-3">3<\/span>/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/services\?show=withdrawn"[^>]*>Withdrawn<span class="font-medium text-ink-3">1<\/span>/);
    expect(html).toContain('aria-label="Filter services"');
  });

  it("marks the chosen view, and only that one, and All when nothing is chosen", () => {
    for (const show of ["live", "withdrawn"] as ServiceShow[]) expect(list({ show }).match(/aria-current="true"/g), show).toHaveLength(1);
    expect(list({ show: "withdrawn" })).toMatch(/aria-current="true"[^>]*>Withdrawn</);
    expect(list()).toMatch(/aria-current="true"[^>]*>All</);
  });

  it("has Add a service, an ink pill that goes to the new service form", () => {
    expect(list()).toMatch(/<a [^>]*class="[^"]*bg-ink[^"]*"[^>]*href="\/admin\/services\/new"[^>]*>Add a service</);
  });
});

describe("AdminServiceList, the table", () => {
  it("has the board's columns in its order, and a hidden one for the way in", () => {
    const html = list();
    const headings = ["Service", "Duration", "Price", "Consultation first", "On the site"].map((heading) => html.indexOf(`>${heading}</th>`));

    expect(headings.every((position) => position > -1)).toBe(true);
    expect([...headings].sort((a, b) => a - b)).toEqual(headings);
    expect(html).toContain('<span class="sr-only">Open</span>');
  });

  it("makes the name the link to the service's form, stretched over its row, one for each service", () => {
    const html = list();

    for (const service of services) expect(html, service.name).toMatch(new RegExp(`<a [^>]*href="/admin/services/${service.id}"[^>]*>${service.name}</a>`));
    expect(html.match(/href="\/admin\/services\/\d+"/g)).toHaveLength(services.length);
    expect(html.match(/after:absolute after:inset-0/g)).toHaveLength(services.length);
  });

  it("keeps the order the API sent", () => {
    const html = list();

    expect(html.indexOf("Consultation<")).toBeLessThan(html.indexOf("Hydra Facial"));
    expect(html.indexOf("Hydra Facial")).toBeLessThan(html.indexOf("Facials"));
  });

  it("shows the duration in the mono face and the price from the API, both at the right", () => {
    const html = list();

    expect(html).toMatch(/text-right font-ref text-\[13px\]">30 min</);
    expect(html).toContain(">60 min<");
    expect(html).toContain(">90 min<");
    expect(html).toMatch(/text-right">Rs\. 15,000</);
    expect(html).toContain(">Rs. 2,500<");
  });

  it("says a consultation comes first for every treatment and for no consultation, as chips", () => {
    const html = list();
    const chip = (word: string) => [...html.matchAll(new RegExp(`<span class="([^"]*)">${word}</span>`, "g"))].map((match) => match[1]);

    expect(chip("Required")).toHaveLength(3);
    expect(chip("Not needed")).toHaveLength(1);
    expect(chip("Required")[0]).toContain("bg-amber-tint text-amber");
    expect(chip("Not needed")[0]).toContain("bg-paper-3");
  });

  it("says which are offered on the site and which are withdrawn, as chips", () => {
    const html = list();
    const chip = (word: string) => [...html.matchAll(new RegExp(`<span class="([^"]*)">${word}</span>`, "g"))].map((match) => match[1]);

    expect(chip("Offered")).toHaveLength(3);
    expect(chip("Withdrawn")).toHaveLength(1);
    expect(chip("Offered")[0]).toContain("bg-green-tint text-green");
    expect(chip("Withdrawn")[0]).toContain("bg-clay-tint text-clay");
    expect(chip("Offered")[0]).toContain("h-6 px-2.5 text-[12px]");
  });

  it("ends each row with a chevron a screen reader skips", () => {
    expect(list().match(/<svg class="inline text-ink-off"[^>]*aria-hidden="true"/g)).toHaveLength(services.length);
  });

  it("says under the table what taking a service off the site does, as the board does", () => {
    expect(list()).toContain("Taking a service off the site shows the withdrawn state on its treatment page. It does not touch appointments already booked against it.");
  });
});

describe("AdminServiceList, a view", () => {
  it("shows only the services of the chosen pill, with the counts of the whole list", () => {
    const offered = list({ show: "live" });
    expect(offered).toContain("Hydra Facial");
    expect(offered).not.toContain("Lip Blushing");

    const withdrawn = list({ show: "withdrawn" });
    expect(withdrawn).toContain("Lip Blushing");
    expect(withdrawn).not.toContain("Hydra Facial");
    expect(withdrawn).toMatch(/>All<span class="font-medium text-ink-3">4<\/span>/);
  });

  it("says nothing is in the view, and to try another", () => {
    const html = list({ services: [aService()], show: "withdrawn" });

    expect(html).toContain("Nothing is withdrawn");
    expect(html).toContain("Try another filter.");
    expect(list({ services: [aService({ active: false })], show: "live" })).toContain("Nothing is offered");
  });

  it("says there are no services yet, and to add the first", () => {
    const html = list({ services: [] });

    expect(html).toContain("No services yet");
    expect(html).toContain("Add the first one.");
    expect(html).not.toContain("<table");
  });
});
