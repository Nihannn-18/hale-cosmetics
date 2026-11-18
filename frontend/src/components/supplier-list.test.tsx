import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SupplierList } from "@/components/supplier-list";
import { aSupplier } from "@/lib/inventory-fixtures";

const view = (suppliers = [aSupplier()]) => renderToStaticMarkup(<SupplierList suppliers={suppliers} />);

describe("SupplierList", () => {
  it("says there are none, and where to add one, when the list is empty", () => {
    const html = view([]);

    expect(html).toContain("There are no suppliers yet. Choose New supplier to add the first.");
    expect(html).not.toContain(">Phone<");
  });

  it("has a column for the supplier and one for the phone", () => {
    const html = view();

    expect(html.indexOf(">Supplier<")).toBeGreaterThan(-1);
    expect(html.indexOf(">Supplier<")).toBeLessThan(html.indexOf(">Phone<"));
  });

  it("makes each name the button that edits that supplier, and shows the phone beside it", () => {
    const html = view([aSupplier({ id: 1, name: "Colombo Botanicals", phone: "0112345678" })]);

    expect(html).toMatch(/<button[^>]*aria-label="Edit Colombo Botanicals"[^>]*>Colombo Botanicals<\/button>/);
    expect(html).toContain(">0112345678<");
  });

  it("shows a dash for a supplier with no phone", () => {
    const html = view([aSupplier({ phone: undefined })]);

    expect(html).toContain(">—<");
  });

  it("lists the suppliers in the order the API sent them", () => {
    const html = view([aSupplier({ id: 2, name: "Second" }), aSupplier({ id: 1, name: "First" })]);

    expect(html.indexOf("Second")).toBeLessThan(html.indexOf("First"));
  });
});
