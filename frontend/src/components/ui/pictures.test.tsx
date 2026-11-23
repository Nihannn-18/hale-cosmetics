import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Photo } from "@/components/ui/photo";
import { ProductFrame, ProductFrameView } from "@/components/ui/product-frame";
import { ProductPlate } from "@/components/ui/product-plate";

// Pictures in the v2 design (DS-v2-Pictures.dc.html): a stock photograph in a slot that does not depend on it, and a product picture in a
// 3:4 frame that is the photograph, edge to edge, with the plate when there is no photograph yet.
describe("Photo", () => {
  it("fills its slot and keeps the photograph's shape out of the layout (cover, with the slot's own focal point)", () => {
    const html = renderToStaticMarkup(<Photo slot="treatmentFacial" sizes="50vw" />);

    expect(html).toContain("%2Fphotos%2Ftreatment-facial.jpg");
    expect(html).toContain("object-cover");
    expect(html).toContain("object-position:50% 34%");
    expect(html).toContain('sizes="50vw"');
  });

  it("is graded with the one shared photograph tone", () => {
    expect(renderToStaticMarkup(<Photo slot="introMask" />)).toContain("photo-tone");
  });

  it("describes itself for a screen reader, or is silent when it is decoration", () => {
    expect(renderToStaticMarkup(<Photo slot="ctaFerns" />)).toContain('alt="Dark green fern fronds in low light."');
    expect(renderToStaticMarkup(<Photo slot="ctaFerns" decorative />)).toContain('alt=""');
  });

  it("has its own focal point on a phone where the design gives one (the hero)", () => {
    const html = renderToStaticMarkup(<Photo slot="hero" />);

    expect(html).toContain("--focal:50% 45%");
    expect(html).toContain("--focal-phone:46% 42%");
  });

  it("can be the one image that is fetched first (the hero is the page's largest paint)", () => {
    const first = renderToStaticMarkup(<Photo slot="hero" preload />);
    const later = renderToStaticMarkup(<Photo slot="introMask" />);

    expect(first).toContain('<link rel="preload" as="image"');
    expect(first).toContain('fetchPriority="high"');
    expect(first).not.toContain('loading="lazy"');
    expect(later).toContain('loading="lazy"');
    expect(later).not.toContain('rel="preload"');
  });
});

describe("ProductPlate", () => {
  const plate = (props: Partial<Parameters<typeof ProductPlate>[0]> = {}) =>
    renderToStaticMarkup(<ProductPlate name="Vitamin C Serum" size="15 ml" packaging="DROPPER" {...props} />);

  it.each([
    ["DROPPER", "dropper"],
    ["JAR", "jar"],
    ["TUBE", "tube"],
    ["SOAP", "soap"],
    ["OIL_BOTTLE", "oil"],
  ] as const)("draws a %s as %s", (packaging, drawing) => {
    expect(plate({ packaging })).toContain(`data-packaging="${drawing}"`);
  });

  it("puts the printed box beside the container on every plate, and the size on the box", () => {
    for (const packaging of ["DROPPER", "JAR", "TUBE", "SOAP", "OIL_BOTTLE"] as const) {
      const html = plate({ packaging });

      expect(html).toContain("plate2__box");
      expect(html).toMatch(/plate2__box-size[^>]*data-size="15 ml"/);
    }
  });

  it("draws the size on the box as part of the picture, not as page text (the name says the size to a screen reader)", () => {
    const css = readFileSync(new URL("./product-plate.css", import.meta.url), "utf8");

    expect(plate()).not.toMatch(/plate2__box-size[^>]*>15 ml</);
    expect(css).toContain(".plate2__box-size::after { content: attr(data-size);");
    expect(plate()).toContain('aria-label="Vitamin C Serum, 15 ml"');
  });

  it("writes the product's name as real text on the label and on the box", () => {
    const html = plate();

    expect(html.match(/Vitamin C Serum/g)!.length).toBeGreaterThanOrEqual(2);
  });

  it("is one image to a screen reader, named after the product and its size", () => {
    const html = plate();

    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Vitamin C Serum, 15 ml"');
  });

  it("hides from a screen reader when the name is written beside it (a card, a cart line)", () => {
    const html = plate({ decorative: true });

    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('role="img"');
  });

  it("is the 3:4 set with no ingredient props, and no prototype label", () => {
    const html = plate();

    expect(html).toContain("plate2__wall");
    expect(html).toContain("plate2__plinth");
    expect(html).not.toMatch(/awaiting|prop/i);
  });

  it("draws the soap bar in front of its box, in the colour of the soap", () => {
    expect(plate({ packaging: "SOAP", name: "Charcoal Soap" })).toContain('data-bar="charcoal"');
    expect(plate({ packaging: "SOAP", name: "Kojic Soap" })).toContain('data-bar="kojic"');
    expect(plate({ packaging: "SOAP", name: "Rose Soap" })).toContain('data-bar="plain"');
  });

  it("takes the accent of its colours from the product's name", () => {
    expect(plate({ packaging: "SOAP", name: "Charcoal Soap" })).toContain('data-accent="charcoal"');
    expect(plate()).toMatch(/data-accent="(orange|blue|green|purple|gold|red)"/);
  });

  describe("the drawing", () => {
    const css = readFileSync(fileURLToPath(new URL("./product-plate.css", import.meta.url)), "utf8");

    it("is a 3:4 container, so everything in it is measured in the frame's own width (cqw)", () => {
      expect(css).toMatch(/\.plate2 \{[^}]*aspect-ratio: 3 \/ 4;/);
      expect(css).toMatch(/\.plate2 \{[^}]*container-type: inline-size;/);
    });

    it("stands the product group where the photograph has it: its base at 80 percent of the height, about 45 percent wide", () => {
      const bottom = Number(/\.plate2__group \{[^}]*bottom: ([\d.]+)cqw;/.exec(css)?.[1]);
      const box = Number(/\.plate2__box \{[^}]*width: ([\d.]+)cqw;/.exec(css)?.[1]);

      // A 3:4 frame is 133.3 cqw high, so a base 26.7 cqw above the bottom is at 80 percent of the height.
      expect(1 - bottom / (100 * (4 / 3))).toBeCloseTo(0.8, 2);
      expect(box).toBe(21);
    });
  });
});

describe("ProductFrame", () => {
  const frame = (props: Partial<Parameters<typeof ProductFrame>[0]> = {}) =>
    renderToStaticMarkup(
      <ProductFrame name="Vitamin C Serum" size="15 ml" packaging="DROPPER" imageUrl="/uploads/vitamin-c.jpg" imageAlt="Vitamin C Serum on the cream set." {...props} />,
    );

  it("is the photograph edge to edge in a 3:4 frame with the 8 px corner, no mat, no padding", () => {
    const html = frame();

    expect(html).toContain('src="/uploads/vitamin-c.jpg"');
    expect(html).toContain('alt="Vitamin C Serum on the cream set."');
    expect(html).toContain("aspect-photo");
    expect(html).toContain("rounded-card");
    expect(html).toContain("overflow-hidden");
    expect(html).toContain("object-cover");
    expect(html).not.toMatch(/object-contain|padding|\bp-\d/);
  });

  it("is never graded: the owner's photographs stay exactly as shot", () => {
    const html = frame();

    expect(html).toContain("photo-owner");
    expect(html).not.toContain("photo-tone");
  });

  it("sits on cream while it loads, with a cream shimmer behind the picture (not grey)", () => {
    const html = frame();

    expect(html).toContain("bg-cream");
    expect(html).toContain("skeleton-cream");
  });

  it("falls back to the plate when there is no photograph", () => {
    const html = frame({ imageUrl: null });

    expect(html).not.toContain("<img");
    expect(html).toContain("plate2");
    expect(html).toContain('data-packaging="dropper"');
  });

  it("takes the alt text of the product, or its name, and none when it is decoration", () => {
    expect(frame({ imageAlt: null })).toContain('alt="Vitamin C Serum"');
    expect(frame({ decorative: true })).toContain('alt=""');
  });

  describe("crops, all inside the safe box", () => {
    it("shows everything at 3:4", () => {
      expect(frame()).toContain("object-position:50% 50%");
    });

    it("trims only the top at 4:5", () => {
      const html = frame({ ratio: "4:5" });

      expect(html).toContain("aspect-[4/5]");
      expect(html).toContain("object-position:50% 100%");
    });

    it("trims the top and the bottom at 1:1, centred 62 percent down", () => {
      const html = frame({ ratio: "1:1" });

      expect(html).toContain("aspect-square");
      expect(html).toContain("object-position:50% 62%");
    });

    it("never offers a wide frame", () => {
      // @ts-expect-error a wide frame is not a ratio this component has
      expect(() => frame({ ratio: "16:9" })).not.toThrow();
      // @ts-expect-error a wide frame is not a ratio this component has
      expect(frame({ ratio: "16:9" })).not.toContain("aspect-video");
    });

    it.each([
      [64, "size-16", "rounded-panel"],
      [48, "size-12", "rounded-pill"],
      [40, "size-10", "rounded-thumb"],
    ] as const)("crops a %s px thumbnail to the product group, about 1.75 times zoomed", (thumb, size, corner) => {
      const html = frame({ thumb });

      expect(html).toContain(size);
      expect(html).toContain(corner);
      expect(html).toContain("scale:1.75");
      expect(html).toContain("transform-origin:50% 60%");
      expect(html).not.toContain("aspect-photo");
    });
  });

  it("zooms the photograph 1.03 inside its clip when its card is hovered, and not for reduced motion", () => {
    const html = frame();

    expect(html).toContain("group-hover/card:scale-[1.03]");
    expect(html).toContain("motion-reduce:group-hover/card:scale-100");
  });

  it("can carry the name that morphs into the product page", () => {
    expect(frame({ morph: true })).toContain("product-morph");
    expect(frame()).not.toContain("product-morph");
  });

  describe("out of stock", () => {
    it("puts a glass chip on the picture's corner and leaves the photograph in full colour", () => {
      const html = frame({ outOfStock: true });

      expect(html).toMatch(/<span[^>]*glass-photo[^>]*>Out of stock<\/span>/);
      expect(html).toContain("left-3 top-3");
      expect(html).not.toMatch(/grayscale|saturate|opacity-\d/);
    });

    it("shows no chip when it is in stock", () => {
      expect(frame()).not.toContain("Out of stock");
    });
  });

  describe("a picture that could not load", () => {
    const failed = renderToStaticMarkup(
      <ProductFrameView
        name="Charcoal Soap"
        size="100 g"
        packaging="SOAP"
        imageUrl="/uploads/gone.jpg"
        imageAlt={null}
        failed
        onFail={() => {}}
        ratio="3:4"
      />,
    );

    it("shows the plate instead, with a glass chip that says so", () => {
      expect(failed).not.toContain("<img");
      expect(failed).toContain('data-packaging="soap"');
      expect(failed).toMatch(/<span[^>]*glass-photo[^>]*>Picture could not load<\/span>/);
      expect(failed).toContain("bottom-3 left-3");
    });

    it("leaves the chips to the main frame when it is only a preview crop, which is too small to hold them", () => {
      const crop = (props: Partial<Parameters<typeof ProductFrameView>[0]>) =>
        renderToStaticMarkup(
          <ProductFrameView name="Charcoal Soap" packaging="SOAP" imageUrl="/uploads/gone.jpg" failed onFail={() => {}} ratio="1:1" outOfStock {...props} />,
        );

      expect(crop({})).toContain("Picture could not load");
      expect(crop({})).toContain("Out of stock");
      expect(crop({ chips: false })).not.toContain("Picture could not load");
      expect(crop({ chips: false })).not.toContain("Out of stock");
    });
  });
});
