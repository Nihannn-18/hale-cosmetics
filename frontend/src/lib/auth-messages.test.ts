import { describe, expect, it } from "vitest";

import { ACCOUNT_CREATED_STATUS, SIGNED_IN_STATUS, describeFailure, formatWait, loginWord, registerWord } from "@/lib/auth-messages";
import type { PostResult } from "@/lib/browser-api";

type Failure = Extract<PostResult<unknown>, { ok: false }>;

function failure(status: number, code: string, message: string, fieldErrors: Failure["error"]["fieldErrors"] = [], extra = {}): Failure {
  return { ok: false, status, error: { code, message, fieldErrors }, ...extra };
}

describe("formatWait", () => {
  it.each([
    [1, "1 second"],
    [42, "42 seconds"],
    [59, "59 seconds"],
    [60, "1 minute"],
    [61, "2 minutes"],
    [600, "10 minutes"],
    [3600, "60 minutes"],
  ])("says %i seconds as %s", (seconds, text) => {
    expect(formatWait(seconds)).toBe(text);
  });
});

describe("describeFailure", () => {
  it("shows the API's own words for a wrong email or password, on the form", () => {
    const result = describeFailure(failure(401, "UNAUTHENTICATED", "Email or password is incorrect."), ["email", "password"]);

    expect(result).toEqual({ formError: "Email or password is incorrect.", fieldErrors: {} });
  });

  it("puts each field problem next to its field", () => {
    const result = describeFailure(
      failure(400, "VALIDATION_FAILED", "Some values are not valid.", [
        { field: "phone", message: "Enter a Sri Lankan phone number." },
        { field: "password", message: "size must be between 10 and 128" },
      ]),
      ["fullName", "email", "phone", "password"],
    );

    expect(result.fieldErrors).toEqual({
      phone: "Enter a Sri Lankan phone number.",
      password: "size must be between 10 and 128",
    });
    expect(result.formError).toBeUndefined();
  });

  it("shows a field problem on the form when the form has no such field", () => {
    const result = describeFailure(
      failure(400, "VALIDATION_FAILED", "Some values are not valid.", [{ field: "somethingElse", message: "is bad" }]),
      ["email"],
    );

    expect(result.fieldErrors).toEqual({});
    expect(result.formError).toBe("Some values are not valid.");
  });

  it("puts an email that already has an account on the email field", () => {
    const result = describeFailure(
      failure(409, "EMAIL_TAKEN", "An account with that email already exists. Try logging in instead."),
      ["email"],
    );

    expect(result).toEqual({
      fieldErrors: { email: "An account with that email already exists. Try logging in instead." },
    });
  });

  it("tells the person how long to wait when they are sent away for trying too often", () => {
    const result = describeFailure(failure(429, "RATE_LIMITED", "Too many attempts.", [], { retryAfterSeconds: 120 }), ["email"]);

    expect(result.formError).toBe("Too many attempts. Please wait 2 minutes and try again.");
  });

  it("still says something useful when 429 has no Retry-After", () => {
    expect(describeFailure(failure(429, "RATE_LIMITED", "Too many attempts."), []).formError).toBe(
      "Too many attempts. Please wait a little and try again.",
    );
  });

  it("passes on the message for a network failure or anything else", () => {
    const result = describeFailure(failure(0, "NETWORK_ERROR", "We could not reach the server."), []);

    expect(result.formError).toBe("We could not reach the server.");
  });
});

describe("the customer's button words", () => {
  it("say Sign in at rest, Signing in while it works and Signed in once it has worked, until the next page arrives", () => {
    expect(loginWord({ submitting: false, redirecting: false })).toBe("Sign in");
    expect(loginWord({ submitting: true, redirecting: false })).toBe("Signing in");
    expect(loginWord({ submitting: false, redirecting: true })).toBe("Signed in");
    expect(loginWord({ submitting: true, redirecting: true })).toBe("Signed in");
  });

  it("say Create account, Creating your account and Account created in the same way", () => {
    expect(registerWord({ submitting: false, redirecting: false })).toBe("Create account");
    expect(registerWord({ submitting: true, redirecting: false })).toBe("Creating your account");
    expect(registerWord({ submitting: false, redirecting: true })).toBe("Account created");
    expect(registerWord({ submitting: true, redirecting: true })).toBe("Account created");
  });

  it("tell a screen reader what happened, without promising anything", () => {
    expect(SIGNED_IN_STATUS).toBe("Signed in. Taking you on.");
    expect(ACCOUNT_CREATED_STATUS).toBe("Your account is ready. Taking you on.");
  });
});
