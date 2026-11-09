import { describe, expect, it } from "vitest";

import { formatPrice } from "@/lib/money";

// The API sends money as a string with two decimals ("2000.00", LKR). The shop only formats it for
// display. It never adds, multiplies or rounds a price: totals are the server's job (rule R7).
describe("formatPrice", () => {
  it.each([
    ["2000.00", "Rs. 2,000"],
    ["1750.00", "Rs. 1,750"],
    ["999.00", "Rs. 999"],
    ["12500.00", "Rs. 12,500"],
    ["1234567.00", "Rs. 1,234,567"],
    ["0.00", "Rs. 0"],
  ])("formats %s as %s", (price, text) => {
    expect(formatPrice(price)).toBe(text);
  });

  it("shows the cents only when they are not zero", () => {
    expect(formatPrice("1750.50")).toBe("Rs. 1,750.50");
    expect(formatPrice("1750.05")).toBe("Rs. 1,750.05");
  });

  it("pads a single decimal digit to two", () => {
    expect(formatPrice("2000.5")).toBe("Rs. 2,000.50");
  });

  it("accepts a whole number without decimals", () => {
    expect(formatPrice("2000")).toBe("Rs. 2,000");
  });

  it.each(["", "abc", "-5.00", "1,000.00", "1e3", "12.345", " 100.00", "100.00 ", ".50", "1."])(
    "refuses %j instead of showing a wrong price",
    (price) => {
      expect(() => formatPrice(price)).toThrow(RangeError);
    },
  );
});
