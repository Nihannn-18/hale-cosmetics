import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { StatusBadge } from "@/components/status-badge";

const html = (status: Parameters<typeof StatusBadge>[0]["status"], variant?: "plain" | "dot") =>
  renderToStaticMarkup(<StatusBadge status={status} variant={variant} />);

// The status chips of the designs: outlined, never filled for a pending state, green for good, clay for bad.
describe("StatusBadge", () => {
  it("says the status in the lifecycle's words", () => {
    expect(html("PLACED")).toContain(">Placed<");
    expect(html("DISPATCHED")).toContain(">Dispatched<");
    expect(html("CANCELLED")).toContain(">Cancelled<");
  });

  it("is a quiet outline for a status that is neither good nor bad", () => {
    for (const status of ["PLACED", "READY", "DISPATCHED"] as const) {
      const markup = html(status);
      expect(markup, status).toContain("border-espresso-900/25");
      expect(markup, status).not.toContain("forest");
      expect(markup, status).not.toContain("clay");
    }
  });

  it("is green for Confirmed and Completed", () => {
    for (const status of ["CONFIRMED", "COMPLETED"] as const) {
      expect(html(status), status).toContain("text-forest-700");
    }
    expect(html("CONFIRMED")).not.toContain("clay");
  });

  it("is clay for Cancelled", () => {
    expect(html("CANCELLED")).toContain("text-clay-700");
    expect(html("CANCELLED")).not.toContain("forest");
  });

  it("has no dot in the plain look, as in the account list, and a dot in the dot look, as on the confirmation", () => {
    expect(html("PLACED")).not.toContain("size-[5px]");
    expect(html("PLACED", "plain")).not.toContain("size-[5px]");
    expect(html("PLACED", "dot")).toContain("size-[5px]");
  });

  it("colours the dot like the chip and hides it from screen readers", () => {
    expect(html("CONFIRMED", "dot")).toContain("bg-forest-500");
    expect(html("CANCELLED", "dot")).toContain("bg-clay-500");
    expect(html("PLACED", "dot")).toContain('aria-hidden="true"');
  });

  it("is a different height in the two looks, as the designs draw them", () => {
    expect(html("PLACED", "plain")).toContain("h-6");
    expect(html("PLACED", "dot")).toContain("h-[26px]");
  });
});
