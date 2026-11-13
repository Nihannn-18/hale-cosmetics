import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { OwnerPanel } from "@/components/owner-panel";
import type { PackagingType, Product } from "@/lib/catalogue";

function product(id: number, packagingType: PackagingType): Product {
  return {
    id,
    name: `Product ${id}`,
    description: null,
    howToUse: null,
    sizeLabel: null,
    price: "1000.00",
    categoryId: 1,
    categoryName: "Serums",
    packagingType,
    imageUrl: null,
    imageAlt: null,
    inStock: true,
  };
}

// The right half of the owner's sign in. The design leaves it as a sand gradient for the owner's own imagery. The
// dashboard has no 3D, so this is a still composition of the real products' plates and a lotus.
describe("OwnerPanel", () => {
  it("draws one plate for each product given, none of them announced to a screen reader", () => {
    const html = renderToStaticMarkup(
      <OwnerPanel products={[product(1, "DROPPER"), product(2, "JAR"), product(3, "TUBE")]} />,
    );

    expect(html.match(/data-packaging=/g)).toHaveLength(3);
    expect(html).toContain('data-packaging="dropper"');
    expect(html).toContain('data-packaging="jar"');
    expect(html).toContain('data-packaging="tube"');
    expect(html).not.toContain('role="img"');
  });

  it("is a purely decorative panel on the design's sand gradient", () => {
    const html = renderToStaticMarkup(<OwnerPanel products={[]} />);

    expect(html).toMatch(/^<div[^>]*aria-hidden="true"/);
    expect(html).toContain("sand-panel");
  });

  it("still shows the lotus when the catalogue could not be loaded", () => {
    const html = renderToStaticMarkup(<OwnerPanel products={[]} />);

    expect(html).not.toContain("data-packaging");
    expect(html).toContain("<svg");
  });

  it("drifts slowly, the lotus and every plate, and has no canvas", () => {
    const html = renderToStaticMarkup(<OwnerPanel products={[product(1, "DROPPER"), product(2, "JAR")]} />);

    // One drifting lotus plus one drifting wrapper for each of the two plates.
    expect(html.match(/class="[^"]*\bdrift\b/g)).toHaveLength(3);
    expect(html).toMatch(/<svg[^>]*class="[^"]*\bdrift\b/);
    expect(html).not.toContain("<canvas");
  });
});
