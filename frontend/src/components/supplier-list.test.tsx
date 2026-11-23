import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SupplierList } from "@/components/supplier-list";
import { aMaterial, aSupplier } from "@/lib/inventory-fixtures";

const view = (suppliers = [aSupplier()], materials = [aMaterial()]) => renderToStaticMarkup(<SupplierList suppliers={suppliers} materials={materials} />);

// The Suppliers tab (Admin-v2-Materials): Add a supplier, then a card with the shared table.
describe("SupplierList", () => {
  it("has Add a supplier at the right, an ink pill", () => {
    expect(view()).toMatch(/<button [^>]*class="[^"]*bg-ink[^"]*"[^>]*>Add a supplier<\/button>/);
  });

  it("says there are none, and where they come from, when the list is empty, with no table", () => {
    const html = view([]);

    expect(html).toContain("No suppliers yet");
    expect(html).toContain("Add who you buy from. A supplier can be chosen on a material and on a purchase.");
    expect(html).not.toContain("<table");
  });

  it("has a column for the supplier, the phone and how many materials, in a card", () => {
    const html = view();
    const headings = ["Supplier", "Phone", "Materials"].map((heading) => html.indexOf(`>${heading}</th>`));

    expect(headings.every((position) => position > -1)).toBe(true);
    expect([...headings].sort((a, b) => a - b)).toEqual(headings);
    expect(html).toContain("overflow-hidden rounded-card border border-line-1 bg-paper");
  });

  it("draws no Bought this year or Last order: the API sends a supplier's name and phone only", () => {
    const html = view();

    expect(html).not.toContain("Bought this year");
    expect(html).not.toContain("Last order");
  });

  it("makes each name the button that edits that supplier, and shows the phone as it was typed", () => {
    const html = view([aSupplier({ id: 1, name: "Colombo Botanicals", phone: "0112345678" })]);

    expect(html).toMatch(/<button[^>]*aria-label="Edit Colombo Botanicals"[^>]*>Colombo Botanicals<\/button>/);
    expect(html).toContain(">0112345678<");
  });

  it("shows a dash for a supplier with no phone", () => {
    expect(view([aSupplier({ phone: undefined })])).toContain(">—<");
  });

  it("counts the materials that have each supplier as their usual one, from the materials it was given", () => {
    const html = view(
      [aSupplier({ id: 4, name: "Colombo Botanicals" }), aSupplier({ id: 5, name: "Kandy Jars" }), aSupplier({ id: 6, name: "No One" })],
      [
        aMaterial({ id: 1, supplier: { id: 4, name: "Colombo Botanicals" } }),
        aMaterial({ id: 2, supplier: { id: 4, name: "Colombo Botanicals" } }),
        aMaterial({ id: 3, supplier: { id: 5, name: "Kandy Jars" } }),
        aMaterial({ id: 4, supplier: undefined }),
      ],
    );

    expect([...html.matchAll(/text-right">(\d+)<\/td>/g)].map((match) => match[1])).toEqual(["2", "1", "0"]);
  });

  it("lists the suppliers in the order the API sent them", () => {
    const html = view([aSupplier({ id: 2, name: "Second" }), aSupplier({ id: 1, name: "First" })]);

    expect(html.indexOf("Second")).toBeLessThan(html.indexOf("First"));
  });

  it("prints a name as text, never as markup", () => {
    const html = view([aSupplier({ name: "<b>Bold</b>" })]);

    expect(html).not.toContain("<b>Bold");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt;");
  });
});
