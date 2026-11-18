import { describe, expect, it, vi } from "vitest";

import {
  OUTCOME_CHOICES,
  checkOutcome,
  checkRevoke,
  outcomeSavedMessage,
  recordOutcome,
  revokeOutcome,
  REVOKED_MESSAGE,
} from "@/lib/consultation-outcome";
import type { PostResult } from "@/lib/browser-api";

type Send<M extends string> = (method: M, path: string, body: unknown) => Promise<PostResult<unknown>>;

const refusal = (status: number, code: string, message: string, fieldErrors: { field: string; message: string }[] = []): PostResult<unknown> => ({
  ok: false,
  status,
  error: { code, message, fieldErrors },
});

// The owner's record of a consultation (rule R1): one of three outcomes and private notes. Only a suitable outcome, recorded by
// the owner, lets the customer request a treatment; the API enforces that, this only sends what the owner decided.
describe("OUTCOME_CHOICES", () => {
  it("are the design's three, in its order and words", () => {
    expect(OUTCOME_CHOICES).toEqual([
      { outcome: "SUITABLE", label: "Suitable" },
      { outcome: "NOT_SUITABLE", label: "Not suitable" },
      { outcome: "FOLLOW_UP", label: "Follow-up needed" },
    ]);
  });
});

describe("checkOutcome", () => {
  it("asks for an outcome to be chosen", () => {
    expect(checkOutcome(null, "")).toEqual({ outcome: "Choose an outcome." });
  });

  it("takes any of the three with or without notes", () => {
    for (const outcome of ["SUITABLE", "NOT_SUITABLE", "FOLLOW_UP"] as const) expect(checkOutcome(outcome, ""), outcome).toEqual({});
    expect(checkOutcome("SUITABLE", "Skin assessment, no contraindications.")).toEqual({});
  });

  it("holds the notes to what the API takes", () => {
    expect(checkOutcome("SUITABLE", "x".repeat(4000))).toEqual({});
    expect(checkOutcome("SUITABLE", "x".repeat(4001))).toEqual({ notes: "Use 4000 characters or fewer." });
  });
});

describe("checkRevoke", () => {
  it("asks for a reason, as the design says one is required, and holds it to what the API takes", () => {
    expect(checkRevoke("")).toEqual({ reason: "Give a reason." });
    expect(checkRevoke("   ")).toEqual({ reason: "Give a reason." });
    expect(checkRevoke("Skin condition changed since the assessment")).toEqual({});
    expect(checkRevoke("x".repeat(500))).toEqual({});
    expect(checkRevoke("x".repeat(501))).toEqual({ reason: "Use 500 characters or fewer." });
  });
});

describe("recordOutcome", () => {
  it("posts the appointment, the outcome and the trimmed notes to the owner's endpoint", async () => {
    const send = vi.fn<Send<"POST">>(async () => ({ ok: true, status: 201, data: {} }));

    const result = await recordOutcome(17, "SUITABLE", "  Skin assessment.  ", send);

    expect(send).toHaveBeenCalledWith("POST", "/admin/consultations", { appointmentId: 17, outcome: "SUITABLE", notes: "Skin assessment." });
    expect(result).toEqual({ ok: true });
  });

  it("leaves blank notes out", async () => {
    const send = vi.fn<Send<"POST">>(async () => ({ ok: true, status: 201, data: {} }));

    await recordOutcome(17, "FOLLOW_UP", "   ", send);

    expect(send.mock.calls[0][2]).toEqual({ appointmentId: 17, outcome: "FOLLOW_UP" });
  });

  it("gives back the API's own words when it refuses, such as an outcome that is already recorded", async () => {
    const send = vi.fn<Send<"POST">>(async () => refusal(409, "OUTCOME_ALREADY_RECORDED", "An outcome has already been recorded for this consultation."));

    expect(await recordOutcome(17, "SUITABLE", "", send)).toEqual({
      ok: false,
      message: "An outcome has already been recorded for this consultation.",
      sessionEnded: false,
      fieldErrors: {},
    });
  });

  it("puts the API's problem with the notes next to the notes", async () => {
    const send = vi.fn<Send<"POST">>(async () =>
      refusal(400, "VALIDATION_FAILED", "Some values are not valid.", [{ field: "notes", message: "The notes must be 4000 characters or fewer." }]),
    );

    expect(await recordOutcome(17, "SUITABLE", "x", send)).toMatchObject({ ok: false, fieldErrors: { notes: "The notes must be 4000 characters or fewer." } });
  });

  it("says the login has ended for a 401 or a 403", async () => {
    for (const status of [401, 403]) {
      const send = vi.fn<Send<"POST">>(async () => refusal(status, "UNAUTHENTICATED", "x"));

      expect(await recordOutcome(17, "SUITABLE", "", send), String(status)).toMatchObject({
        ok: false,
        message: "Your login has ended. Sign in again.",
        sessionEnded: true,
      });
    }
  });
});

describe("revokeOutcome", () => {
  it("patches the record's revoke endpoint with the trimmed reason", async () => {
    const send = vi.fn<Send<"PATCH">>(async () => ({ ok: true, status: 200, data: {} }));

    const result = await revokeOutcome(5, "  Skin condition changed  ", send);

    expect(send).toHaveBeenCalledWith("PATCH", "/admin/consultations/5/revoke", { reason: "Skin condition changed" });
    expect(result).toEqual({ ok: true });
  });

  it("gives back the API's own words, such as an outcome that was already revoked", async () => {
    const send = vi.fn<Send<"PATCH">>(async () => refusal(409, "ALREADY_REVOKED", "This outcome has already been revoked."));

    expect(await revokeOutcome(5, "x", send)).toEqual({ ok: false, message: "This outcome has already been revoked.", sessionEnded: false, fieldErrors: {} });
  });

  it("puts a problem with the reason next to the reason, and says the login has ended for a 401", async () => {
    const problem = vi.fn<Send<"PATCH">>(async () => refusal(400, "VALIDATION_FAILED", "x", [{ field: "reason", message: "Give a reason." }]));
    const ended = vi.fn<Send<"PATCH">>(async () => refusal(401, "UNAUTHENTICATED", "x"));

    expect(await revokeOutcome(5, "x", problem)).toMatchObject({ fieldErrors: { reason: "Give a reason." } });
    expect(await revokeOutcome(5, "x", ended)).toMatchObject({ sessionEnded: true });
  });
});

describe("the words said when it worked", () => {
  it("says the outcome that was saved, as the design's toast does", () => {
    expect(outcomeSavedMessage("SUITABLE")).toBe("Outcome saved — Suitable");
    expect(outcomeSavedMessage("FOLLOW_UP")).toBe("Outcome saved — Follow-up needed");
  });

  it("says eligibility was revoked", () => {
    expect(REVOKED_MESSAGE).toBe("Eligibility revoked");
  });
});
