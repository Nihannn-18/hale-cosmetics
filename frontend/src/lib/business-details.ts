import { unstable_rethrow } from "next/navigation";

import { apiGet } from "@/lib/api";

// What the landing page's Visit us section may say about the business: the details the owner has confirmed, from the
// API's public GET /business (docs/02-api-design.md, section 3). The owner sets them once in the API's settings
// (BUSINESS_ADDRESS, BUSINESS_EMAIL, BUSINESS_HOURS), and the invoice prints the same ones. The name and the phone are not
// taken from here: every page already has them from lib/business.ts.
export type OpeningHours = { days: string; hours: string };

export type BusinessDetails = {
  email: string | null;
  addressLines: string[];
  openingHours: OpeningHours[];
};

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

// What the API sent, read carefully. It leaves out what the owner has not set, and the page shows nothing for that (never a
// placeholder), so anything missing, blank or malformed is simply nothing.
export function parseBusinessDetails(raw: unknown): BusinessDetails {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { email: null, addressLines: [], openingHours: [] };
  }
  const answer = raw as Record<string, unknown>;

  const addressLines = Array.isArray(answer.addressLines)
    ? answer.addressLines.flatMap((line) => text(line) ?? [])
    : [];

  const openingHours = Array.isArray(answer.openingHours)
    ? answer.openingHours.flatMap((entry): OpeningHours[] => {
        if (typeof entry !== "object" || entry === null) return [];
        const days = text((entry as Record<string, unknown>).days);
        const hours = text((entry as Record<string, unknown>).hours);
        return days && hours ? [{ days, hours }] : [];
      })
    : [];

  return { email: text(answer.email), addressLines, openingHours };
}

// Never throws: if the API cannot be reached the section simply has nothing to show and leaves itself out, so the front
// door never shows an error for something it does not depend on.
export async function loadBusinessDetails(): Promise<BusinessDetails> {
  try {
    return parseBusinessDetails(await apiGet<unknown>("/business"));
  } catch (error) {
    unstable_rethrow(error);
    console.error("The landing page could not load the business details.", error);
    return { email: null, addressLines: [], openingHours: [] };
  }
}
