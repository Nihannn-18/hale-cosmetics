import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SearchForm } from "@/components/search-form";

const form = (overrides: Partial<Parameters<typeof SearchForm>[0]> = {}) =>
  renderToStaticMarkup(<SearchForm action="/admin/customers" q={undefined} placeholder="Search by name" label="Search customers" {...overrides} />);

// The search box of the dashboard lists: a plain form that asks the server again, so it needs no script, and a result can be
// bookmarked. The design draws it as a bordered box with a magnifying glass.
describe("SearchForm", () => {
  it("asks the list again with what was typed", () => {
    const html = form();

    expect(html).toMatch(/<form [^>]*action="\/admin\/customers"[^>]*method="get"/);
    expect(html).toContain('role="search"');
    expect(html).toMatch(/<input [^>]*type="search"[^>]*name="q"/);
  });

  it("has the words it is given, a label for a screen reader and a limit of 100 characters", () => {
    const html = form();

    expect(html).toContain('placeholder="Search by name"');
    expect(html).toContain('aria-label="Search customers"');
    expect(html).toContain('maxLength="100"');
  });

  it("has a button to search with, as well as Enter", () => {
    expect(form()).toMatch(/<button [^>]*type="submit"[^>]*aria-label="Search"/);
  });

  it("shows what was searched for, and nothing when nothing was", () => {
    expect(form({ q: "Nethmi" })).toMatch(/<input [^>]*name="q"[^>]*value="Nethmi"/);
    expect(form()).not.toMatch(/<input [^>]*name="q"[^>]*value=/);
  });

  it("keeps another choice of the page (a status) when it searches, and sends none when there is none", () => {
    expect(form({ keep: { name: "status", value: "UNPAID" } })).toMatch(/<input [^>]*type="hidden"[^>]*name="status"[^>]*value="UNPAID"/);
    expect(form()).not.toContain('type="hidden"');
  });

  it("is a box of the design's size, 38px high", () => {
    expect(form()).toContain("min-h-[38px]");
  });
});
