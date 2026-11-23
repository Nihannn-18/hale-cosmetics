import { describe, expect, it } from "vitest";

import { loginSchema, registerSchema } from "@/lib/auth-schemas";

function messages(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  return Object.fromEntries((result.error?.issues ?? []).map((issue) => [String(issue.path[0]), issue.message]));
}

const validRegistration = {
  fullName: "Nimali Perera",
  email: "nimali@example.com",
  phone: "077 123 4567",
  password: "a-long-enough-password",
};

describe("loginSchema", () => {
  it("accepts an email and a password", () => {
    expect(loginSchema.safeParse({ email: "a@b.lk", password: "x" }).success).toBe(true);
  });

  it("asks for what is missing, in plain words", () => {
    const result = loginSchema.safeParse({ email: "  ", password: "" });

    expect(messages(result)).toEqual({ email: "Enter an email address.", password: "Enter your password." });
  });
});

describe("registerSchema", () => {
  it("accepts a complete registration", () => {
    expect(registerSchema.safeParse(validRegistration).success).toBe(true);
  });

  it("explains every problem at once, next to the field it belongs to", () => {
    const result = registerSchema.safeParse({ fullName: "", email: "nimali@", phone: "12345", password: "short" });

    expect(messages(result)).toEqual({
      fullName: "Enter your name.",
      email: "Please enter a full email address.",
      phone: "Enter a Sri Lankan phone number, for example 077 123 4567.",
      password: "Use at least 10 characters.",
    });
  });

  it("needs a password of at least 10 characters, and 10 is enough", () => {
    expect(registerSchema.safeParse({ ...validRegistration, password: "123456789" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...validRegistration, password: "1234567890" }).success).toBe(true);
  });

  it("ignores spaces around the name, email and phone but never trims the password", () => {
    const parsed = registerSchema.parse({
      fullName: "  Nimali Perera ",
      email: " nimali@example.com ",
      phone: " 0771234567 ",
      password: "  spaces are part of it  ",
    });

    expect(parsed.fullName).toBe("Nimali Perera");
    expect(parsed.email).toBe("nimali@example.com");
    expect(parsed.phone).toBe("0771234567");
    expect(parsed.password).toBe("  spaces are part of it  ");
  });

  it("limits the name to 150 characters like the API", () => {
    expect(registerSchema.safeParse({ ...validRegistration, fullName: "a".repeat(151) }).success).toBe(false);
    expect(registerSchema.safeParse({ ...validRegistration, fullName: "a".repeat(150) }).success).toBe(true);
  });
});
