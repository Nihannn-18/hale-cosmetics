import { describe, expect, it } from "vitest";

import { business, toWhatsAppNumber } from "@/lib/business";

describe("toWhatsAppNumber", () => {
  it("turns a Sri Lankan local number into the international digits wa.me needs", () => {
    expect(toWhatsAppNumber("0777654756")).toBe("94777654756");
  });

  it("ignores spaces and dashes", () => {
    expect(toWhatsAppNumber("077 765 4756")).toBe("94777654756");
    expect(toWhatsAppNumber("077-765-4756")).toBe("94777654756");
  });

  it("refuses a number that is not a Sri Lankan local number", () => {
    expect(() => toWhatsAppNumber("12345")).toThrow(RangeError);
    expect(() => toWhatsAppNumber("+94777654756")).toThrow(RangeError);
  });
});

// The Design System marks this phone number as real. Address, hours, email and bank details are
// placeholders, so they are not here until the owner confirms them.
describe("business", () => {
  it("has the owner's real phone number and its WhatsApp link", () => {
    expect(business.phone).toBe("0777654756");
    expect(business.whatsappUrl).toBe("https://wa.me/94777654756");
  });

  it("does not hold any address or email yet", () => {
    expect(Object.keys(business).sort()).toEqual(["name", "phone", "whatsappUrl"]);
  });
});
