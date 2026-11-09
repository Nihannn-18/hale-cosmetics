export type PlateTone = "sand" | "blush" | "champagne" | "sage";
export type SoapBar = "charcoal" | "kojic" | "plain";

// The plate's background tint comes from the category (decided 2026-11-09). The API has no tone field,
// so the owner's own category names are matched here and anything new falls back to sand.
const TONE_BY_CATEGORY: Record<string, PlateTone> = {
  serums: "sand",
  "sun care": "champagne",
  whitening: "blush",
  "blemish care": "sage",
  soaps: "champagne",
  hair: "sand",
  body: "blush",
};

export function plateTone(categoryName: string): PlateTone {
  return TONE_BY_CATEGORY[categoryName.trim().toLowerCase()] ?? "sand";
}

// The design draws the soap bar in front of its box, dark for charcoal and pale gold for kojic. The API
// has no colour field, so this reads the product name. Every other soap gets the plain bar.
export function soapBar(productName: string): SoapBar {
  const name = productName.toLowerCase();
  if (name.includes("charcoal")) return "charcoal";
  if (name.includes("kojic")) return "kojic";
  return "plain";
}
