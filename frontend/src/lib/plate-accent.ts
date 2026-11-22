import type { PackagingType } from "@/lib/catalogue";
import { soapBar } from "@/lib/plate";

// The accent colour of a plate's label and box (the v2 boards give each product its own). The names are drawn in product-plate.css,
// where the colours live. The API has no colour field, so the accent is chosen from the product's name: the same name always gets the
// same accent, so a grid is varied and steady, and a charcoal or kojic soap gets the colours its packaging has in the design.
export const PLATE_ACCENTS = ["orange", "blue", "green", "purple", "gold", "red"] as const;
export type PlateAccent = (typeof PLATE_ACCENTS)[number] | "charcoal";

export function plateAccent(name: string, packaging: PackagingType): PlateAccent {
  const normal = name.trim().toLowerCase();

  if (packaging === "SOAP") {
    const bar = soapBar(normal);
    if (bar === "charcoal") return "charcoal";
    if (bar === "kojic") return "gold";
  }

  let hash = 0;
  for (const letter of normal) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  return PLATE_ACCENTS[hash % PLATE_ACCENTS.length];
}
