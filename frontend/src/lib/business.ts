// Business details the owner has confirmed. The phone number is the one on the owner's flyers and the
// Design System marks it as real. The address, opening hours, email and bank details in the designs are
// placeholders: they are not here until the owner confirms them, and they are never hard-coded elsewhere.

// wa.me wants the number in international form without "+" or spaces: 0777654756 becomes 94777654756.
export function toWhatsAppNumber(localNumber: string): string {
  const digits = localNumber.replace(/[\s-]/g, "");
  if (!/^0\d{9}$/.test(digits)) {
    throw new RangeError(`Not a Sri Lankan local number: ${JSON.stringify(localNumber)}`);
  }
  return `94${digits.slice(1)}`;
}

const PHONE = "0777654756";

export const business = {
  name: "HALE Cosmetics & Aesthetics",
  phone: PHONE,
  whatsappUrl: `https://wa.me/${toWhatsAppNumber(PHONE)}`,
} as const;
