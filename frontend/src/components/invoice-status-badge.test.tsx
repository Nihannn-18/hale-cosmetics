import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import type { InvoiceStatus } from "@/lib/invoices";

const badge = (status: InvoiceStatus, variant?: "plain" | "dot") => renderToStaticMarkup(<InvoiceStatusBadge status={status} variant={variant} />);

// The design's chips: a gold outline for an invoice that is still owed, green for Paid and clay for Void.
describe("InvoiceStatusBadge", () => {
  it("says the status in the lifecycle's own words", () => {
    expect(badge("UNPAID")).toContain(">Unpaid<");
    expect(badge("PARTIALLY_PAID")).toContain(">Partially paid<");
    expect(badge("PAID")).toContain(">Paid<");
    expect(badge("VOID")).toContain(">Void<");
  });

  it("draws an invoice that is still owed with a gold outline, and no fill", () => {
    for (const status of ["UNPAID", "PARTIALLY_PAID"] as const) {
      const html = badge(status);
      expect(html, status).toContain("border-champagne-500");
      expect(html, status).toContain("text-champagne-900");
      expect(html, status).not.toContain("bg-forest");
      expect(html, status).not.toContain("bg-clay");
    }
  });

  it("draws Paid green and Void clay, tinted as the design has them", () => {
    expect(badge("PAID")).toMatch(/border-forest-500\/40 bg-forest-500\/8 text-forest-700/);
    expect(badge("VOID")).toMatch(/border-clay-500\/40 bg-clay-500\/7 text-clay-700/);
  });

  it("is the list's chip by default: 24px high, with no dot", () => {
    const html = badge("UNPAID");

    expect(html).toContain("h-6");
    expect(html).toContain("rounded-[12px]");
    expect(html).not.toContain("rounded-full");
  });

  it("is the detail's pill with a dot when asked: 30px high, in the status's own colour", () => {
    const owed = badge("PARTIALLY_PAID", "dot");
    expect(owed).toContain("h-[30px]");
    expect(owed).toContain("rounded-[15px]");
    expect(owed).toContain("bg-champagne-500");
    expect(owed).toContain('aria-hidden="true"');

    expect(badge("PAID", "dot")).toContain("bg-forest-500");
    expect(badge("VOID", "dot")).toContain("bg-clay-500");
  });
});
