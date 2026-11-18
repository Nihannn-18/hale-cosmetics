import { describe, expect, it, vi } from "vitest";

import type { BrowserEnv } from "@/lib/browser-api";
import { anAppointment } from "@/lib/booking-fixtures";
import type { ColomboNow } from "@/lib/booking-time";
import type { RequestOutcome } from "@/lib/consultation";
import {
  buildTreatmentRequest,
  checkTreatment,
  requestTreatment,
  submitTreatment,
  type TreatmentEffects,
  type TreatmentValues,
} from "@/lib/treatment-request";

const VALID: TreatmentValues = { concern: "Dull skin", date: "2026-11-26", slot: "11.00" };
const NOW: ColomboNow = { date: "2026-11-25", minutes: 12 * 60 };

// A treatment request is sent by a logged-in customer who has passed the consultation gate (rule R1, enforced by the API). The
// form asks for a date, a time and, if they like, a few words; the account's own details are used by the API.
describe("checkTreatment", () => {
  it("is empty for a complete request", () => {
    expect(checkTreatment(VALID, () => NOW)).toEqual({});
  });

  it("asks for a date and a time, in the consultation form's words", () => {
    expect(checkTreatment({ ...VALID, date: "", slot: "" }, () => NOW)).toEqual({
      date: "Choose a preferred date.",
      slot: "Choose a preferred time.",
    });
  });

  it("refuses a time on today that has passed, and a date that has gone", () => {
    expect(checkTreatment({ ...VALID, date: "2026-11-25", slot: "9.30" }, () => NOW)).toEqual({ slot: "Choose a time that has not passed." });
    expect(checkTreatment({ ...VALID, date: "2026-11-24" }, () => NOW)).toEqual({ date: "Choose a preferred date." });
  });

  it("keeps the concern optional and not longer than the API takes", () => {
    expect(checkTreatment({ ...VALID, concern: "" }, () => NOW)).toEqual({});
    expect(checkTreatment({ ...VALID, concern: "x".repeat(1000) }, () => NOW)).toEqual({});
    expect(checkTreatment({ ...VALID, concern: "x".repeat(1001) }, () => NOW)).toEqual({ concern: "Use 1000 characters or fewer." });
  });

  it("uses the real clock when none is handed in", () => {
    expect(checkTreatment({ ...VALID, date: "2000-01-01" }).date).toBe("Choose a preferred date.");
  });
});

// The body of POST /appointments/treatment. There is no contact detail, status, type, confirmed time or resource in it, and
// the API would ignore one (rule R2: a request is not a booking).
describe("buildTreatmentRequest", () => {
  it("sends the treatment, the time they asked for in Colombo's offset, and the concern", () => {
    expect(buildTreatmentRequest(VALID, 2)).toEqual({
      serviceId: 2,
      requestedStart: "2026-11-26T11:00:00+05:30",
      notes: "Dull skin",
    });
  });

  it("trims the concern and leaves a blank one out", () => {
    expect(buildTreatmentRequest({ ...VALID, concern: "  skin  " }, 2).notes).toBe("skin");
    expect(buildTreatmentRequest({ ...VALID, concern: "   " }, 2)).not.toHaveProperty("notes");
  });

  it("holds nothing the API must not be told", () => {
    expect(Object.keys(buildTreatmentRequest(VALID, 2)).sort()).toEqual(["notes", "requestedStart", "serviceId"]);
  });
});

function browser(answer: () => Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  const env: BrowserEnv = {
    fetch: vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({ url, init });
      return answer();
    }),
    cookies: () => "XSRF-TOKEN=token",
    apiBaseUrl: "http://api.test",
  };
  return { env, calls };
}

function refusal(status: number, code: string, message: string, fieldErrors: { field: string; message: string }[] = []) {
  return () => Response.json({ code, message, fieldErrors }, { status });
}

describe("requestTreatment", () => {
  const request = buildTreatmentRequest(VALID, 2);

  it("posts to the treatment endpoint and hands back what the API created", async () => {
    const { env, calls } = browser(() => Response.json(anAppointment({ type: "TREATMENT", serviceName: "Hydra Facial" }), { status: 201 }));

    const outcome = await requestTreatment(request, env);

    expect(calls[0].url).toBe("http://api.test/api/v1/appointments/treatment");
    expect(calls[0].init.method).toBe("POST");
    expect(JSON.parse(String(calls[0].init.body))).toEqual(request);
    expect(outcome).toEqual({ status: "sent", appointment: anAppointment({ type: "TREATMENT", serviceName: "Hydra Facial" }) });
  });

  it("shows the API's own words when the consultation gate is closed (rule R1)", async () => {
    const { env } = browser(
      refusal(409, "TREATMENT_REQUIRES_CONSULTATION", "You need a consultation before a treatment can be requested."),
    );

    expect(await requestTreatment(request, env)).toEqual({
      status: "failed",
      formError: "You need a consultation before a treatment can be requested.",
      fieldErrors: {},
    });
  });

  it("puts the API's problems with the time and the notes next to those fields", async () => {
    const { env } = browser(
      refusal(400, "VALIDATION_FAILED", "Some values are not valid.", [
        { field: "requestedStart", message: "Choose a date and time in the future." },
        { field: "notes", message: "The notes must be 1000 characters or fewer." },
      ]),
    );

    expect(await requestTreatment(request, env)).toEqual({
      status: "failed",
      fieldErrors: { slot: "Choose a date and time in the future.", concern: "The notes must be 1000 characters or fewer." },
    });
  });

  it("shows a problem with the treatment itself on the form, in the API's words", async () => {
    const { env } = browser(
      refusal(400, "VALIDATION_FAILED", "Some values are not valid.", [{ field: "serviceId", message: "A consultation is requested from its own page." }]),
    );

    expect(await requestTreatment(request, env)).toEqual({
      status: "failed",
      formError: "A consultation is requested from its own page.",
      fieldErrors: {},
    });
  });

  it("says the login has ended for a 401, and not 'Authentication required'", async () => {
    const { env } = browser(refusal(401, "UNAUTHENTICATED", "Authentication required."));

    expect(await requestTreatment(request, env)).toEqual({
      status: "failed",
      formError: "Your login has ended. Log in again to send your request.",
      fieldErrors: {},
    });
  });

  it("says how long to wait when rate limited, and that it could not be reached when the network fails", async () => {
    const limited = browser(() => Response.json({ code: "RATE_LIMITED", message: "x", fieldErrors: [] }, { status: 429, headers: { "Retry-After": "90" } }));
    const down: BrowserEnv = {
      fetch: vi.fn(async () => {
        throw new TypeError("network");
      }),
      cookies: () => "XSRF-TOKEN=token",
      apiBaseUrl: "http://api.test",
    };

    expect(await requestTreatment(request, limited.env)).toEqual({
      status: "failed",
      formError: "Too many attempts. Please wait 2 minutes and try again.",
      fieldErrors: {},
    });
    expect(await requestTreatment(request, down)).toEqual({
      status: "failed",
      formError: "We could not reach the server. Check your connection and try again.",
      fieldErrors: {},
    });
  });

  it("does not trust an answer that is not an appointment", async () => {
    const { env } = browser(() => Response.json({ hello: "world" }, { status: 201 }));

    const outcome = await requestTreatment(request, env);

    expect(outcome.status).toBe("failed");
    expect((outcome as Extract<RequestOutcome, { status: "failed" }>).formError).toContain("We could not confirm your request");
  });
});

function effects(outcome: RequestOutcome) {
  const calls: string[] = [];
  const handlers: TreatmentEffects = {
    send: vi.fn(async () => {
      calls.push("send");
      return outcome;
    }),
    saveBooking: () => void calls.push("save"),
    goToSent: () => void calls.push("go"),
  };
  return { handlers, calls };
}

describe("submitTreatment", () => {
  it("points out problems and sends nothing", async () => {
    const { handlers, calls } = effects({ status: "sent", appointment: anAppointment() });

    const result = await submitTreatment({ ...VALID, date: "" }, 2, handlers, () => NOW);

    expect(result).toEqual({ kind: "invalid", errors: { date: "Choose a preferred date." } });
    expect(calls).toEqual([]);
  });

  it("sends the request for that treatment, keeps it and moves on, in that order", async () => {
    const { handlers, calls } = effects({ status: "sent", appointment: anAppointment() });

    const result = await submitTreatment(VALID, 2, handlers, () => NOW);

    expect(result).toEqual({ kind: "sent" });
    expect(calls).toEqual(["send", "save", "go"]);
    expect(handlers.send).toHaveBeenCalledWith(buildTreatmentRequest(VALID, 2));
  });

  it("hands the API's refusal back and touches nothing else", async () => {
    const refused: RequestOutcome = { status: "failed", formError: "You need another consultation before a treatment can be requested.", fieldErrors: {} };
    const { handlers, calls } = effects(refused);

    expect(await submitTreatment(VALID, 2, handlers, () => NOW)).toEqual({ kind: "refused", failure: refused });
    expect(calls).toEqual(["send"]);
  });
});
