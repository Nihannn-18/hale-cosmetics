import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ProductPlate } from "@/components/product-plate";
import type { Product } from "@/lib/catalogue";

const serum: Pick<Product, "name" | "sizeLabel" | "packagingType" | "categoryName" | "imageUrl" | "imageAlt"> = {
  name: "Alpha Arbutin Serum",
  sizeLabel: "15 ml",
  packagingType: "DROPPER",
  categoryName: "Serums",
  imageUrl: null,
  imageAlt: null,
};

function render(overrides: Partial<typeof serum> = {}, props: { decorative?: boolean; tilt?: boolean } = {}) {
  return renderToStaticMarkup(<ProductPlate product={{ ...serum, ...overrides }} {...props} />);
}

describe("ProductPlate without a photo", () => {
  it.each([
    ["DROPPER", "dropper"],
    ["JAR", "jar"],
    ["TUBE", "tube"],
    ["SOAP", "soap"],
    ["OIL_BOTTLE", "slim"],
  ] as const)("draws the %s packaging", (packagingType, drawing) => {
    const html = render({ packagingType });

    expect(html).toContain(`data-packaging="${drawing}"`);
    expect(html.match(/data-packaging="/g)).toHaveLength(1);
  });

  it.each(["DROPPER", "JAR", "TUBE", "SOAP", "OIL_BOTTLE"] as const)(
    "puts the product name on the %s label as real text",
    (packagingType) => {
      const html = render({ packagingType });

      expect(html).toMatch(/<[^>]*data-plate-name[^>]*>Alpha Arbutin Serum</);
    },
  );

  it("puts the size on the label as real text for packaging that has room for it", () => {
    for (const packagingType of ["DROPPER", "JAR", "TUBE"] as const) {
      expect(render({ packagingType })).toMatch(/<[^>]*data-plate-size[^>]*>15 ml</);
    }
  });

  it("leaves the size line out when the product has no size", () => {
    const html = render({ sizeLabel: null });

    expect(html).not.toContain("data-plate-size");
    expect(html).toContain("Alpha Arbutin Serum");
  });

  it("takes the background tint from the category", () => {
    expect(render({ categoryName: "Sun care" })).toContain('data-tone="champagne"');
    expect(render({ categoryName: "Blemish care" })).toContain('data-tone="sage"');
    expect(render({ categoryName: "Something new" })).toContain('data-tone="sand"');
  });

  it("gives the charcoal soap its dark bar and an unknown soap the plain one", () => {
    expect(render({ packagingType: "SOAP", name: "Charcoal Soap" })).toContain('data-bar="charcoal"');
    expect(render({ packagingType: "SOAP", name: "Kojic Soap" })).toContain('data-bar="kojic"');
    expect(render({ packagingType: "SOAP", name: "Goat Milk Soap" })).toContain('data-bar="plain"');
    expect(render({ packagingType: "DROPPER" })).not.toContain("data-bar");
  });

  it("describes itself to a screen reader as one image named after the product", () => {
    const html = render();

    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Alpha Arbutin Serum, 15 ml"');
  });

  it("names the image after the product alone when there is no size", () => {
    expect(render({ sizeLabel: null })).toContain('aria-label="Alpha Arbutin Serum"');
  });

  it("hides itself from a screen reader when the name is written next to it", () => {
    const html = render({}, { decorative: true });

    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('role="img"');
    expect(html).not.toContain("aria-label");
  });

  it("shows markup characters in a product name as text, not as markup", () => {
    const html = render({ name: "<script>alert(1)</script>" });

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("switches the tilt off for the product page viewer", () => {
    expect(render({}, { tilt: false })).toContain('data-tilt="off"');
    expect(render()).toContain('data-tilt="on"');
  });
});

describe("ProductPlate with a photo", () => {
  const withPhoto = { imageUrl: "https://images.example.test/arbutin.webp", imageAlt: "The amber bottle on a sand plinth" };

  it("shows the photo in the same frame instead of the drawing", () => {
    const html = render(withPhoto);

    expect(html).toContain('src="https://images.example.test/arbutin.webp"');
    expect(html).not.toContain("data-packaging");
    expect(html).not.toContain("data-plate-name");
  });

  it("uses the owner's alt text", () => {
    expect(render(withPhoto)).toContain('alt="The amber bottle on a sand plinth"');
  });

  it("falls back to the product name when there is no alt text", () => {
    expect(render({ ...withPhoto, imageAlt: null })).toContain('alt="Alpha Arbutin Serum"');
  });

  it("leaves the alt text empty when the name is written next to the photo", () => {
    const html = render(withPhoto, { decorative: true });

    expect(html).toContain('alt=""');
  });

  it("keeps the tinted frame behind the photo", () => {
    expect(render(withPhoto)).toContain('data-tone="sand"');
  });
});
