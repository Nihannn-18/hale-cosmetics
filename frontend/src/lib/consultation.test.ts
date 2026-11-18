import { describe, expect, it, vi } from "vitest";

import type { BrowserEnv } from "@/lib/browser-api";
import { anAppointment } from "@/lib/booking-fixtures";
import type { ColomboNow } from "@/lib/booking-time";
import {
  buildConsultationRequest,
  checkConsultation,
  completeConsultationRequest,
  consultationSchema,
  requestConsultation,
  submitConsultation,
  type ConsultationEffects,
  type ConsultationValues,
  type RequestOutcome,
} from "@/lib/consultation";

const VALID: ConsultationValues = {
  fullName: "Nimali Perera",
  phone: "077 123 4567",
  email: "nimali@example.lk",
  concern: "Pigmentation on my cheeks",
  date: "2026-11-26",
  slot: "11.00",
};

const NOW: ColomboNow = { date: "2026-11-25", minutes: 12 * 60 };

function problems(values: Partial<ConsultationValues>, asGuest = true, now: ColomboNow = NOW): Record<string, string> {
  const result = consultationSchema({ asGuest, now: () => now }).safeParse({ ...VALID, ...values });
  if (result.success) return {};
  const found: Record<string, string> = {};
  for (const issue of result.error.issues) found[String(issue.path[0])] ??= issue.message;
  return found;
}

// What the consultation form checks before it sends anything. The API checks everything again and its answer always wins;
// the messages are the same as checkout's, so a mistake reads the same on every form.
describe("consultationSchema for a guest", () => {
  it("accepts a complete request", () => {
    expect(problems({})).toEqual({});
  });

  it("asks for a name, and not more than the API allows", () => {
    expect(problems({ fullName: "  " }).fullName).toBe("Enter your name.");
    expect(problems({ fullName: "x".repeat(151) }).fullName).toBe("Use 150 characters or fewer.");
    expect(problems({ fullName: "x".repeat(150) }).fullName).toBeUndefined();
  });

  it("wants a Sri Lankan phone number, typed any way", () => {
    for (const typed of ["0771234567", "077 123 4567", "+94 77 123 4567"]) expect(problems({ phone: typed }).phone, typed).toBeUndefined();
    for (const typed of ["", "12345", "not a phone"]) {
      expect(problems({ phone: typed }).phone, typed).toBe("Enter a Sri Lankan phone number, for example 077 123 4567.");
    }
  });

  it("wants a full email address", () => {
    expect(problems({ email: "nimali@example.lk" }).email).toBeUndefined();
    for (const typed of ["", "nimali", "nimali@"]) expect(problems({ email: typed }).email, typed).toBe("Please enter a full email address.");
    expect(problems({ email: `${"a".repeat(250)}@example.lk` }).email).toBe("Use 255 characters or fewer.");
  });
});

describe("consultationSchema for a logged-in customer", () => {
  it("does not ask for contact details: the API uses the account's own", () => {
    expect(problems({ fullName: "", phone: "", email: "" }, false)).toEqual({});
  });

  it("still asks for a date and a time", () => {
    expect(problems({ date: "", slot: "" }, false)).toEqual({
      date: "Choose a preferred date.",
      slot: "Choose a preferred time.",
    });
  });
});

describe("consultationSchema, the date and time", () => {
  it("asks for a date and a time, in the design's words", () => {
    expect(problems({ date: "" }).date).toBe("Choose a preferred date.");
    expect(problems({ slot: "" }).slot).toBe("Choose a preferred time.");
  });

  it("refuses a time that is not one of the offered slots", () => {
    expect(problems({ slot: "10.15" }).slot).toBe("Choose a preferred time.");
    expect(problems({ slot: "11:00" }).slot).toBe("Choose a preferred time.");
  });

  it("refuses a date that is not a date or that has gone", () => {
    expect(problems({ date: "tomorrow" }).date).toBe("Choose a preferred date.");
    expect(problems({ date: "2026-13-40" }).date).toBe("Choose a preferred date.");
    expect(problems({ date: "2026-11-24" }).date).toBe("Choose a preferred date.");
  });

  it("gives one complaint, about the date, when the date has gone, and none about the time", () => {
    expect(problems({ date: "2026-11-24", slot: "9.30" })).toEqual({ date: "Choose a preferred date." });
  });

  it("refuses a time on today that has passed, and takes one that has not", () => {
    expect(problems({ date: "2026-11-25", slot: "9.30" }).slot).toBe("Choose a time that has not passed.");
    expect(problems({ date: "2026-11-25", slot: "12.30" }).slot).toBeUndefined();
  });

  it("reads the time when it is checked, not when the form was made", () => {
    let now: ColomboNow = { date: "2026-11-25", minutes: 8 * 60 };
    const schema = consultationSchema({ asGuest: true, now: () => now });
    const values = { ...VALID, date: "2026-11-25", slot: "9.30" };

    expect(schema.safeParse(values).success).toBe(true);
    now = { date: "2026-11-25", minutes: 10 * 60 };
    expect(schema.safeParse(values).success).toBe(false);
  });
});

describe("consultationSchema, the concern", () => {
  it("is optional, as in the design", () => {
    expect(problems({ concern: "" }).concern).toBeUndefined();
    expect(problems({ concern: "   " }).concern).toBeUndefined();
  });

  it("is not more than the API takes", () => {
    expect(problems({ concern: "x".repeat(1000) }).concern).toBeUndefined();
    expect(problems({ concern: "x".repeat(1001) }).concern).toBe("Use 1000 characters or fewer.");
  });
});

// The body of POST /appointments/consultation. A status, a type, a confirmed time, a resource or a reference could not be
// sent from here (rule R2), and neither can a service: the API picks the Consultation service.
describe("buildConsultationRequest", () => {
  it("sends a guest's contact details, the time they asked for and their concern", () => {
    expect(buildConsultationRequest(VALID, true)).toEqual({
      customer: { fullName: "Nimali Perera", phone: "077 123 4567", email: "nimali@example.lk" },
      requestedStart: "2026-11-26T11:00:00+05:30",
      notes: "Pigmentation on my cheeks",
    });
  });

  it("sends no contact details for a logged-in customer", () => {
    const request = buildConsultationRequest(VALID, false);

    expect(request).not.toHaveProperty("customer");
    expect(request.requestedStart).toBe("2026-11-26T11:00:00+05:30");
  });

  it("trims what was typed and leaves out a blank concern", () => {
    const request = buildConsultationRequest({ ...VALID, fullName: "  Nimali  ", phone: " 0771234567 ", email: " n@e.lk ", concern: "   " }, true);

    expect(request.customer).toEqual({ fullName: "Nimali", phone: "0771234567", email: "n@e.lk" });
    expect(request).not.toHaveProperty("notes");
    expect(buildConsultationRequest({ ...VALID, concern: "  skin  " }, true).notes).toBe("skin");
  });

  it("holds nothing the API must not be told", () => {
    expect(Object.keys(buildConsultationRequest(VALID, true)).sort()).toEqual(["customer", "notes", "requestedStart"]);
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

function refusal(status: number, code: string, message: string, fieldErrors: { field: string; message: string }[] = [], headers: HeadersInit = {}) {
  return () => Response.json({ code, message, fieldErrors }, { status, headers });
}

describe("requestConsultation", () => {
  const request = buildConsultationRequest(VALID, true);

  it("posts the request and hands back what the API created", async () => {
    const { env, calls } = browser(() => Response.json(anAppointment(), { status: 201 }));

    const outcome = await requestConsultation(request, env);

    expect(calls[0].url).toBe("http://api.test/api/v1/appointments/consultation");
    expect(calls[0].init.method).toBe("POST");
    expect(JSON.parse(String(calls[0].init.body))).toEqual(request);
    expect(outcome).toEqual({ status: "sent", appointment: anAppointment() });
  });

  it("puts the API's field problems next to the right fields", async () => {
    const { env } = browser(
      refusal(400, "VALIDATION_FAILED", "Some values are not valid.", [
        { field: "customer.fullName", message: "Enter your name." },
        { field: "customer.phone", message: "Enter a Sri Lankan phone number, for example 077 123 4567." },
        { field: "customer.email", message: "Enter a valid email address." },
        { field: "notes", message: "The notes must be 1000 characters or fewer." },
      ]),
    );

    expect(await requestConsultation(request, env)).toEqual({
      status: "failed",
      fieldErrors: {
        fullName: "Enter your name.",
        phone: "Enter a Sri Lankan phone number, for example 077 123 4567.",
        email: "Enter a valid email address.",
        concern: "The notes must be 1000 characters or fewer.",
      },
    });
  });

  it("puts a problem with the time next to the time slots", async () => {
    const { env } = browser(
      refusal(400, "VALIDATION_FAILED", "Some values are not valid.", [{ field: "requestedStart", message: "Choose a date and time in the future." }]),
    );

    expect(await requestConsultation(request, env)).toEqual({
      status: "failed",
      fieldErrors: { slot: "Choose a date and time in the future." },
    });
  });

  it("shows a problem with something that is not a field on the form, so it is never lost", async () => {
    const { env } = browser(
      refusal(400, "VALIDATION_FAILED", "Some values are not valid.", [{ field: "serviceId", message: "A treatment is requested from its own page." }]),
    );

    expect(await requestConsultation(request, env)).toEqual({ status: "failed", formError: "Some values are not valid.", fieldErrors: {} });
  });

  it("says how long to wait when the API is rate limiting", async () => {
    const { env } = browser(refusal(429, "RATE_LIMITED", "Too many.", [], { "Retry-After": "120" }));

    const outcome = await requestConsultation(request, env);

    expect(outcome).toEqual({ status: "failed", formError: "Too many attempts. Please wait 2 minutes and try again.", fieldErrors: {} });
  });

  it("says it could not be reached when the network fails", async () => {
    const env: BrowserEnv = {
      fetch: vi.fn(async () => {
        throw new TypeError("network");
      }),
      cookies: () => "XSRF-TOKEN=token",
      apiBaseUrl: "http://api.test",
    };

    expect(await requestConsultation(request, env)).toEqual({
      status: "failed",
      formError: "We could not reach the server. Check your connection and try again.",
      fieldErrors: {},
    });
  });

  it("does not trust an answer that is not an appointment, and does not say the request was sent", async () => {
    const { env } = browser(() => Response.json({ hello: "world" }, { status: 201 }));

    const outcome = await requestConsultation(request, env);

    expect(outcome.status).toBe("failed");
    expect((outcome as Extract<RequestOutcome, { status: "failed" }>).formError).toContain("We could not confirm your request");
  });
});

function effects(outcome: RequestOutcome) {
  const calls: string[] = [];
  const sent = { appointment: undefined as unknown };
  const handlers: ConsultationEffects = {
    send: vi.fn(async () => {
      calls.push("send");
      return outcome;
    }),
    saveBooking: (appointment) => {
      calls.push("save");
      sent.appointment = appointment;
    },
    goToSent: () => calls.push("go"),
  };
  return { handlers, calls, sent };
}

describe("completeConsultationRequest", () => {
  it("sends, then keeps the request for the page that confirms it, then goes there, in that order", async () => {
    const { handlers, calls, sent } = effects({ status: "sent", appointment: anAppointment() });

    const failure = await completeConsultationRequest(VALID, true, handlers);

    expect(failure).toBeNull();
    expect(calls).toEqual(["send", "save", "go"]);
    expect(sent.appointment).toEqual(anAppointment());
  });

  it("sends exactly the body the form describes", async () => {
    const { handlers } = effects({ status: "sent", appointment: anAppointment() });

    await completeConsultationRequest(VALID, false, handlers);

    expect(handlers.send).toHaveBeenCalledWith(buildConsultationRequest(VALID, false));
  });

  it("touches nothing when the API refuses, and hands the refusal back so the form can show why", async () => {
    const refused: RequestOutcome = { status: "failed", formError: "Too many attempts.", fieldErrors: { slot: "Choose a date and time in the future." } };
    const { handlers, calls } = effects(refused);

    expect(await completeConsultationRequest(VALID, true, handlers)).toEqual(refused);
    expect(calls).toEqual(["send"]);
  });
});

// The form's own checking, as a plain value: the first problem of each field, keyed by the form's field names.
describe("checkConsultation", () => {
  it("is empty for a complete request", () => {
    expect(checkConsultation(VALID, true, () => NOW)).toEqual({});
  });

  it("gives the first problem of every field that has one", () => {
    expect(checkConsultation({ ...VALID, fullName: "", phone: "1", email: "x", date: "", slot: "" }, true, () => NOW)).toEqual({
      fullName: "Enter your name.",
      phone: "Enter a Sri Lankan phone number, for example 077 123 4567.",
      email: "Please enter a full email address.",
      date: "Choose a preferred date.",
      slot: "Choose a preferred time.",
    });
  });

  it("does not check contact details for a logged-in customer", () => {
    expect(checkConsultation({ ...VALID, fullName: "", phone: "", email: "" }, false, () => NOW)).toEqual({});
  });

  it("uses the real clock when none is handed in", () => {
    expect(checkConsultation({ ...VALID, date: "2000-01-01" }, true).date).toBe("Choose a preferred date.");
  });
});

describe("submitConsultation", () => {
  it("points out problems and sends nothing", async () => {
    const { handlers, calls } = effects({ status: "sent", appointment: anAppointment() });

    const result = await submitConsultation({ ...VALID, fullName: "" }, true, handlers, () => NOW);

    expect(result).toEqual({ kind: "invalid", errors: { fullName: "Enter your name." } });
    expect(calls).toEqual([]);
  });

  it("sends a complete request, keeps it and moves on", async () => {
    const { handlers, calls } = effects({ status: "sent", appointment: anAppointment() });

    const result = await submitConsultation(VALID, true, handlers, () => NOW);

    expect(result).toEqual({ kind: "sent" });
    expect(calls).toEqual(["send", "save", "go"]);
  });

  it("hands the API's refusal back and touches nothing else", async () => {
    const refused: RequestOutcome = { status: "failed", formError: "Too many attempts.", fieldErrors: {} };
    const { handlers, calls } = effects(refused);

    const result = await submitConsultation(VALID, true, handlers, () => NOW);

    expect(result).toEqual({ kind: "refused", failure: refused });
    expect(calls).toEqual(["send"]);
  });
});
