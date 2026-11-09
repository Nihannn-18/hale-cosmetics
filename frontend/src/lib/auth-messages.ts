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
