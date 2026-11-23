import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PhotoCard } from "@/components/photo-field";
import type { PhotoState } from "@/lib/admin-catalogue";

type Props = Parameters<typeof PhotoCard>[0];

const URL = "http://localhost:8080/media/products/a.png";

function card(overrides: Partial<Props> = {}) {
  const props: Props = {
    imageUrl: URL,
    size: { width: 900, height: 1200 },
    state: "ok",
    name: "Vitamin C Serum",
    sizeLabel: "15 ml",
    packaging: "DROPPER",
    alt: { name: "photoAlt", defaultValue: "An amber dropper bottle and its printed box on a stone ledge." },
    altText: "An amber dropper bottle and its printed box on a stone ledge.",
    altLocked: false,
    onFile: () => {},
    ...overrides,
  };
  return renderToStaticMarkup(<PhotoCard {...props} />);
}

const none = (overrides: Partial<Props> = {}) => card({ imageUrl: null, size: null, state: "none", altText: "", ...overrides });

// The photograph card of the product form (Admin-v2-Catalogue): a dashed drop box with no photograph, the shop's crops with one.
describe("PhotoCard with no photograph", () => {
  it("is a dashed box that asks to drop a photograph or choose a file, and says what shape and size to use", () => {
    const html = none();

    expect(html).toContain(">The photograph<");
    expect(html).toMatch(/<div class="[^"]*border-2 border-dashed[^"]*"/);
    expect(html).toContain("Drop a photograph here, or choose a file");
    expect(html).toContain("JPG, PNG or WebP, up to 5 MB. Portrait, 3 wide to 4 tall. At least 1200 px on the short side.");
    expect(html).toMatch(/<button [^>]*>Choose a file<\/button>/);
  });

  it("says Missing in an amber chip", () => {
    expect(none()).toMatch(/<span class="[^"]*bg-amber-tint text-amber[^"]*">Missing<\/span>/);
  });

  it("has a real file input that takes only the three types the API takes, named for a screen reader", () => {
    const input = none().match(/<input [^>]*type="file"[^>]*>/)?.[0] ?? "";

    expect(input).toContain('accept="image/jpeg,image/png,image/webp"');
    expect(input).toContain('aria-label="Photograph file"');
    expect(input).toContain("sr-only");
  });

  it("shows no crops, no description field and no Replace button yet", () => {
    const html = none();

    expect(html).not.toContain("the shop frame");
    expect(html).not.toContain("Photo description");
    expect(html).not.toContain("Replace the photograph");
    expect(html).not.toContain("<img");
  });

  it("shows a problem with the file, in clay, as an alert", () => {
    expect(none({ fileError: "Use a JPG, PNG or WebP image." })).toMatch(/<p role="alert" class="[^"]*text-clay[^"]*">Use a JPG, PNG or WebP image\.<\/p>/);
    expect(none()).not.toContain('role="alert"');
  });
});

describe("PhotoCard with a photograph", () => {
  it("shows the four crops the shop uses, each with its caption: 3:4, round, square and 40 px", () => {
    const html = card();

    for (const caption of ["3:4 — the shop frame", "round", "square", "40 px"]) expect(html, caption).toContain(`font-ref text-[11px] text-ink-3">${caption}</div>`);
    expect(html.match(/<img /g)).toHaveLength(4);
    expect(html.match(new RegExp(`src="${URL}"`, "g"))).toHaveLength(4);
  });

  it("lets the crops wrap onto a second row on a phone, so the card never makes the page scroll sideways", () => {
    expect(card()).toContain("mt-3.5 flex flex-wrap items-end gap-x-3.5 gap-y-4");
  });

  it("draws the 3:4 frame 168 px wide, the round and square crops 84 px, and the thumbnail 40 px", () => {
    const html = card();

    expect(html).toContain("relative w-[168px]");
    expect(html).toContain("aspect-photo");
    expect(html).toMatch(/size-\[84px\] overflow-hidden rounded-pill/);
    expect(html).toMatch(/size-\[84px\] overflow-hidden rounded-card/);
    expect(html).toContain("size-10 rounded-thumb");
  });

  it("describes the picture to a screen reader once, on the 3:4 frame, and leaves the other crops quiet", () => {
    const html = card();

    expect(html.match(/alt="An amber dropper bottle and its printed box on a stone ledge\."/g)).toHaveLength(1);
    expect(html.match(/alt=""/g)).toHaveLength(3);
  });

  it("says Yours, 3:4 in a green chip, and draws no ring and no advisory for a picture that is 3:4", () => {
    const html = card();

    expect(html).toMatch(/<span class="[^"]*bg-green-tint text-green[^"]*">Yours, 3:4<\/span>/);
    expect(html).not.toContain("inset_0_0_0_2px");
    expect(html).not.toContain("not 3:4.");
  });

  it("has Replace the photograph", () => {
    expect(card()).toMatch(/<button [^>]*>Replace the photograph<\/button>/);
  });
});

describe("PhotoCard with a photograph that is not 3:4", () => {
  const odd = (overrides: Partial<Props> = {}) => card({ state: "odd" as PhotoState, size: { width: 1600, height: 1200 }, ...overrides });

  it("says Not 3:4 in an amber chip and rings the 3:4 frame in amber", () => {
    const html = odd();

    expect(html).toMatch(/<span class="[^"]*bg-amber-tint text-amber[^"]*">Not 3:4<\/span>/);
    expect(html).toContain("shadow-[inset_0_0_0_2px_var(--color-amber)]");
  });

  it("says which shape it is and what the shop will do, and that nothing is blocked", () => {
    const html = odd();

    expect(html).toMatch(/<strong class="[^"]*text-amber[^"]*">This photograph is 4:3, not 3:4\.<\/strong>/);
    expect(html).toContain("the shop will crop the middle of it");
    expect(html).toContain("nothing is blocked");
  });

  it("writes an odd shape as its size", () => {
    expect(odd({ size: { width: 1234, height: 987 } })).toContain("This photograph is 1234 × 987 px, not 3:4.");
  });

  it("draws no advisory until the picture's size is known, even when told it is odd", () => {
    expect(odd({ size: null })).not.toContain("not 3:4.");
  });
});

describe("PhotoCard, the description", () => {
  it("is a boxed field labelled Photo description and required, which asks for plain words", () => {
    const html = card();

    expect(html).toMatch(/<label [^>]*>Photo description <span class="text-clay">· required<\/span><\/label>/);
    expect(html).toContain('placeholder="What is in the picture, for someone who cannot see it"');
    expect(html).toContain("Plain words: “An amber dropper bottle and its printed box on a stone ledge.” Not the product name again.");
    expect(html).toContain("h-[42px]");
  });

  it("shows the board's problem in clay when the description is missing, with the field flagged", () => {
    const html = card({ altError: "Write a photo description before you save. The shop cannot publish a picture without one." });

    expect(html).toMatch(/<p [^>]*role="alert"[^>]*>Write a photo description before you save\. The shop cannot publish a picture without one\.<\/p>/);
    expect(html).toContain('aria-invalid="true"');
  });

  it("is read-only for a saved photograph, because the API saves the description with the file, and says how to change it", () => {
    const html = card({ altLocked: true });

    expect(html).toMatch(/<input [^>]*readOnly=""/);
    expect(html).toContain("To change the description, replace the photograph: the two are saved together.");
    expect(html).not.toContain("Plain words:");
  });

  it("can be typed in for a photograph that has just been chosen", () => {
    expect(card({ altLocked: false })).not.toMatch(/<input [^>]*readOnly/);
  });
});
