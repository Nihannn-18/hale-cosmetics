import { beforeEach, describe, expect, it, vi } from "vitest";

import { TreatmentsWithData, VisitUsWithData } from "@/components/home-with-data";
import { TreatmentsSection, VisitUs } from "@/components/home-sections";
import { loadBusinessDetails } from "@/lib/business-details";
import type { Service } from "@/lib/catalogue";
import { loadServices } from "@/lib/shop";

vi.mock("@/lib/shop", () => ({ loadServices: vi.fn() }));
vi.mock("@/lib/business-details", () => ({ loadBusinessDetails: vi.fn() }));

const services = vi.mocked(loadServices);
const details = vi.mocked(loadBusinessDetails);

function service(id: number): Service {
  return { id, name: `Service ${id}`, description: null, price: "1000.00", durationMinutes: 30, kind: "TREATMENT" };
}

// The landing page's sections that read from the API. Neither may break the front door: if the API cannot be reached the
// treatments section still says what it says, and Visit us leaves itself out.
describe("TreatmentsWithData", () => {
  beforeEach(() => services.mockReset());

  it("gives the section the services the API sent", async () => {
    services.mockResolvedValue({ status: "ready", services: [service(1), service(2)] });

    const element = await TreatmentsWithData();

    expect(element.type).toBe(TreatmentsSection);
    expect(element.props.services.map((s: Service) => s.id)).toEqual([1, 2]);
  });

  it("gives the section no services, rather than failing, when the API cannot be reached", async () => {
    services.mockResolvedValue({ status: "error" });

    const element = await TreatmentsWithData();

    expect(element.type).toBe(TreatmentsSection);
    expect(element.props.services).toEqual([]);
  });
});

describe("VisitUsWithData", () => {
  beforeEach(() => details.mockReset());

  it("gives the section the details the owner has set", async () => {
    const set = { email: "hello@example.lk", addressLines: ["No. 12"], openingHours: [{ days: "Sunday", hours: "Closed" }] };
    details.mockResolvedValue(set);

    const element = await VisitUsWithData();

    expect(element.type).toBe(VisitUs);
    expect(element.props.details).toEqual(set);
  });
});
