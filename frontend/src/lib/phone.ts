// What a form says about a phone that cannot be a Sri Lankan number. Checkout and the track page share it.
export const PHONE_MESSAGE = "Enter a Sri Lankan phone number, for example 077 123 4567.";

// The same rules as Normalise.phone in the backend: digits with the country code, 94771234567. The API has the
// last word; this lets a form point out a mistake before anything is sent. Returns null when it cannot be a
// Sri Lankan number.
export function normalisePhone(typed: string): string | null {
  let phone = typed.trim();
  if (phone.startsWith("+")) phone = phone.slice(1);

  // Spaces, dashes, dots and brackets are fine; any other character is not part of a number.
  let digits = phone.replace(/[\s().-]/g, "");
  if (!/^\d+$/.test(digits)) return null;

  if (digits.startsWith("0094")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("94")) return digits;
  if (digits.length === 10 && digits.startsWith("0")) return `94${digits.slice(1)}`;
  if (digits.length === 9) return `94${digits}`;
  return null;
}

// The API sends a phone the way it stores it, with the country code: 94771234567. People read and dial 0771234567.
// Anything that is not in the stored form is returned exactly as it was.
export function formatLocalPhone(stored: string): string {
  return /^94\d{9}$/.test(stored) ? `0${stored.slice(2)}` : stored;
}
