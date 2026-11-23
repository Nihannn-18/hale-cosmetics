import type { PostResult } from "@/lib/browser-api";

type Failure = Extract<PostResult<unknown>, { ok: false }>;

// What to show on a form after the API said no: a message for the whole form, and messages next to fields.
export type FailureText = { formError?: string; fieldErrors: Record<string, string> };

export function formatWait(seconds: number): string {
  if (seconds < 60) return seconds === 1 ? "1 second" : `${seconds} seconds`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}

// formFields are the names of the fields this form has. A problem with one of them goes next to that field;
// a problem with anything else goes on the form, so it is never silently lost.
export function describeFailure(failure: Failure, formFields: string[]): FailureText {
  const { error } = failure;

  if (failure.status === 429) {
    const wait = failure.retryAfterSeconds ? formatWait(failure.retryAfterSeconds) : "a little";
    return { formError: `Too many attempts. Please wait ${wait} and try again.`, fieldErrors: {} };
  }

  if (error.code === "EMAIL_TAKEN" && formFields.includes("email")) {
    return { fieldErrors: { email: error.message } };
  }

  const fieldErrors: Record<string, string> = {};
  for (const problem of error.fieldErrors) {
    if (formFields.includes(problem.field) && !(problem.field in fieldErrors)) {
      fieldErrors[problem.field] = problem.message;
    }
  }
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  return { formError: error.message, fieldErrors: {} };
}

// The words on the sign in and create account buttons (the customer's and the owner's) while they work and after they have worked. After a good answer the button keeps holding (a spinner and
// "Signed in") until the next page arrives, instead of going back to "Sign in" for the moment the page takes to change.
export function loginWord({ submitting, redirecting }: { submitting: boolean; redirecting: boolean }): string {
  if (redirecting) return "Signed in";
  return submitting ? "Signing in" : "Sign in";
}

export function registerWord({ submitting, redirecting }: { submitting: boolean; redirecting: boolean }): string {
  if (redirecting) return "Account created";
  return submitting ? "Creating your account" : "Create account";
}

// What a screen reader is told when it has worked (the button's words change, but a reader is not told of a change of words).
export const SIGNED_IN_STATUS = "Signed in. Taking you on.";
export const ACCOUNT_CREATED_STATUS = "Your account is ready. Taking you on.";
