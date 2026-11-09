import { describe, expect, it } from "vitest";

import { normalisePhone } from "@/lib/phone";

// The same cases as the backend's NormaliseTests. The API stays the judge, but the form tells people
// about a mistake before they send it, so both must agree.
describe("normalisePhone", () => {
  it.each([
    ["0771234567", "94771234567"],
    ["077 123 4567", "94771234567"],
    ["077-123-4567", "94771234567"],
    ["(077) 123.4567", "94771234567"],
    ["+94 77 123 4567", "94771234567"],
    ["+94771234567", "94771234567"],
    ["0094771234567", "94771234567"],
    ["94771234567", "94771234567"],
    ["771234567", "94771234567"],
    ["0112345678", "94112345678"],
    ["  0771234567  ", "94771234567"],
  ])("reads %j as %s", (typed, stored) => {
    expect(normalisePhone(typed)).toBe(stored);
  });

  it.each(["", "   ", "abc", "07712345", "077123456789", "+1 202 555 0143", "077 123 45x7", "94 77 123 456", "0"])(
    "refuses %j",
    (typed) => {
      expect(normalisePhone(typed)).toBeNull();
    },
  );
});
