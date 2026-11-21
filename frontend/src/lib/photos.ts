// The stock photographs of the v2 design (design/claude-design-v2/photo-credits.md). They stand in until the owner sends her own salon
// photographs, so each one sits in a slot whose shape does not depend on the picture (cover, with a focal point set per slot): a swap is
// a file change here and nothing else. The names describe what the picture shows, not where it sits. The focal points are the
// Handover's; the alt texts are the boards'. No photograph is ever captioned or described as a customer, a team member, a result or the
// salon's own room. src/lib/photos.test.ts checks every field against the design and the files against the design's export.
export type PhotoSlot = "hero" | "introMask" | "introDropper" | "treatmentFacial" | "treatmentLips" | "ctaFerns" | "consultation";

export type StockPhoto = {
  file: string;
  src: string;
  alt: string;
  // The point of the picture that stays in view when the slot crops it, as an object-position.
  focal: string;
  // Where it is on a phone, when that differs (the hero).
  focalPhone?: string;
  // Where it is used.
  slot: string;
  credit: { photographer: string; source: string; site: "Unsplash" | "Pexels" };
};

function photo(file: string, rest: Omit<StockPhoto, "file" | "src">): StockPhoto {
  return { file, src: `/photos/${file}`, ...rest };
}

export const PHOTOS: Record<PhotoSlot, StockPhoto> = {
  hero: photo("hero-leaf-shadow.jpg", {
    alt: "Daylight falling through leaves onto a cream plaster wall.",
    focal: "50% 45%",
    focalPhone: "46% 42%",
    slot: "The landing page's hero backdrop, and the sign-in pages' photograph",
    credit: {
      photographer: "Monica Valls",
      source: "https://unsplash.com/photos/a-shadow-of-a-tree-on-a-wall-57kTxx2-Qjs",
      site: "Unsplash",
    },
  }),
  introMask: photo("intro-mask.jpg", {
    alt: "A clay mask being brushed on during a facial, in warm light.",
    focal: "50% 38%",
    slot: "The introduction's 3:4 portrait",
    credit: {
      photographer: "Dave Garcia",
      source: "https://www.pexels.com/photo/relaxing-spa-facial-treatment-session-37229301/",
      site: "Pexels",
    },
  }),
  introDropper: photo("intro-dropper-sunlight.jpg", {
    alt: "An amber dropper bottle resting on a pale surface beside cut glass, in sunlight.",
    focal: "56% 52%",
    slot: "The introduction's small tile",
    credit: {
      photographer: "Ksenia Chernaya",
      source: "https://www.pexels.com/photo/clear-brown-glass-bottle-with-liquid-8054400/",
      site: "Pexels",
    },
  }),
  treatmentFacial: photo("treatment-facial.jpg", {
    alt: "A facial massage in a treatment room.",
    focal: "50% 34%",
    slot: "The treatments' large tile, with its glass caption",
    credit: {
      photographer: "Tarapata Anna",
      source: "https://www.pexels.com/photo/woman-having-a-facial-massage-10600179/",
      site: "Pexels",
    },
  }),
  treatmentLips: photo("treatment-lips.jpg", {
    alt: "A close view of a face in soft light.",
    focal: "50% 46%",
    slot: "The treatments' small tile (desktop only)",
    credit: {
      photographer: "Alexander Mass",
      source: "https://www.pexels.com/photo/close-up-of-soft-and-gentle-lips-in-natural-light-36329113/",
      site: "Pexels",
    },
  }),
  ctaFerns: photo("cta-ferns.jpg", {
    alt: "Dark green fern fronds in low light.",
    focal: "50% 50%",
    slot: "The closing band's backdrop, and the owner sign-in's photograph",
    credit: {
      photographer: "Henrik Verle",
      source: "https://www.pexels.com/photo/close-up-photo-of-leaves-3277497/",
      site: "Pexels",
    },
  }),
  consultation: photo("consultation.jpg", {
    alt: "A skin consultation in a bright treatment room.",
    focal: "50% 42%",
    slot: "The consultation request page and the treatments pages (never under text: the room is high key)",
    credit: {
      photographer: "Anna Shvets",
      source: "https://www.pexels.com/photo/a-woman-consulting-with-a-cosmetologist-doctor-4586740/",
      site: "Pexels",
    },
  }),
};
