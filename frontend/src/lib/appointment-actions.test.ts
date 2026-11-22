import { describe, expect, it, vi } from "vitest";

import type { AppointmentAction } from "@/lib/admin-appointments";
import {
  ACTION_DIALOGS,
  actionDoneMessage,
  actionPath,
  prepareAction,
  sendAppointmentAction,
  type ActionForm,
} from "@/lib/appointment-actions";
import type { PostResult } from "@/lib/browser-api";

const FORM: ActionForm = { date: "2026-11-26", time: "11:00", resourceId: "1", reason: "" };

type Send = (method: "POST", path: string, body: unknown) => Promise<PostResult<unknown>>;

const refusal = (status: number, code: string, message: string, fieldErrors: { field: string; message: string }[] = []): PostResult<unknown> => ({
  ok: false,
  status,
  error: { code, message, fieldErrors },
});

describe("actionPath", () => {
  it("is the owner's endpoint for the appointment and the action", () => {
    expect(actionPath(17, "CONFIRM")).toBe("/admin/appointments/17/confirm");
    expect(actionPath(17, "REJECT")).toBe("/admin/appointments/17/reject");
    expect(actionPath(17, "RESCHEDULE")).toBe("/admin/appointments/17/reschedule");
    expect(actionPath(17, "CANCEL")).toBe("/admin/appointments/17/cancel");
    expect(actionPath(17, "COMPLETE")).toBe("/admin/appointments/17/complete");
  });
});

// The five dialogs, in the design's words, adapted to v1: the website sends the customer no message, so no dialog says the
// customer "is told", and rescheduling leaves the appointment Confirmed instead of moving it to a Rescheduled status.
describe("ACTION_DIALOGS", () => {
  it("has a dialog for each of the five actions", () => {
    expect(Object.keys(ACTION_DIALOGS).sort()).toEqual(["CANCEL", "COMPLETE", "CONFIRM", "REJECT", "RESCHEDULE"]);
  });

  it("titles and words them as the board does, and clay for the moves that say no", () => {
    expect(ACTION_DIALOGS.CONFIRM).toMatchObject({ title: "Confirm this appointment", confirmLabel: "Confirm it", tone: "dark", icon: "tick" });
    expect(ACTION_DIALOGS.REJECT).toMatchObject({ title: "Reject this request", confirmLabel: "Reject it", tone: "clay", icon: "cross" });
    expect(ACTION_DIALOGS.RESCHEDULE).toMatchObject({ title: "Reschedule", confirmLabel: "Move it", tone: "dark", icon: "clock" });
    expect(ACTION_DIALOGS.CANCEL).toMatchObject({ title: "Cancel this appointment", confirmLabel: "Cancel it", tone: "clay", icon: "cross" });
    expect(ACTION_DIALOGS.COMPLETE).toMatchObject({ title: "Mark as completed", confirmLabel: "Mark it completed", tone: "dark", icon: "tick" });
  });

  it("back out with the board's 'Leave it' in every dialog, so Cancel is never both the move and the way out", () => {
    for (const dialog of Object.values(ACTION_DIALOGS)) expect(dialog.keepLabel).toBe("Leave it");
  });

  it("warn about a move that cannot be undone, in a rejection and a cancellation only", () => {
    expect(ACTION_DIALOGS.REJECT.warn).toBe("A rejected request cannot be reopened. The customer would have to send a new one.");
    expect(ACTION_DIALOGS.CANCEL.warn).toBe("Cancelling cannot be undone.");
    expect(ACTION_DIALOGS.CONFIRM.warn).toBeUndefined();
    expect(ACTION_DIALOGS.RESCHEDULE.warn).toBeUndefined();
    expect(ACTION_DIALOGS.COMPLETE.warn).toBeUndefined();
  });

  it("label the reason as the board does, and say it is required where it is", () => {
    expect(ACTION_DIALOGS.REJECT.reasonLabel).toBe("Why, for your own records");
    expect(ACTION_DIALOGS.CANCEL.reasonLabel).toBe("Why, for your own records (required)");
  });

  it("never promise that the customer is told, because the website sends nothing in v1", () => {
    for (const dialog of Object.values(ACTION_DIALOGS)) expect(dialog.body).not.toMatch(/customer is told|is told once|included in the message/i);
    for (const action of ["CONFIRM", "REJECT", "RESCHEDULE", "CANCEL"] as const) expect(ACTION_DIALOGS[action].body, action).toContain("Message on WhatsApp");
    expect(ACTION_DIALOGS.CONFIRM.body).toContain("a request becomes a booking");
  });

  it("keep a rescheduled appointment Confirmed, and do not move it to a Rescheduled status", () => {
    expect(ACTION_DIALOGS.RESCHEDULE.body).toContain("status stays Confirmed");
    expect(ACTION_DIALOGS.RESCHEDULE.body).not.toMatch(/moves to Rescheduled/i);
  });

  it("say what the owner is asked for: a time and a resource, a reason, or nothing", () => {
    expect(ACTION_DIALOGS.CONFIRM.fields).toEqual(["when", "resource"]);
    expect(ACTION_DIALOGS.RESCHEDULE.fields).toEqual(["when", "resource"]);
    expect(ACTION_DIALOGS.REJECT.fields).toEqual(["reason"]);
    expect(ACTION_DIALOGS.CANCEL.fields).toEqual(["reason"]);
    expect(ACTION_DIALOGS.COMPLETE.fields).toEqual([]);
  });
});

describe("actionDoneMessage", () => {
  it("says what happened, in the same words as the button", () => {
    expect(actionDoneMessage("CONFIRM")).toBe("Appointment confirmed");
    expect(actionDoneMessage("REJECT")).toBe("Request rejected");
    expect(actionDoneMessage("RESCHEDULE")).toBe("Appointment rescheduled");
    expect(actionDoneMessage("CANCEL")).toBe("Appointment cancelled");
    expect(actionDoneMessage("COMPLETE")).toBe("Appointment marked completed");
  });
});

// What the dialog sends. The API checks everything again (and the clash, inside the transaction, rule R3); this only points
// out what is missing and builds the body.
describe("prepareAction", () => {
  it("builds the time with Colombo's offset and the chosen resource for a confirmation", () => {
    expect(prepareAction("CONFIRM", FORM)).toEqual({ ok: true, body: { start: "2026-11-26T11:00:00+05:30", resourceId: 1 } });
    expect(prepareAction("RESCHEDULE", { ...FORM, time: "14:30", resourceId: "2" })).toEqual({
      ok: true,
      body: { start: "2026-11-26T14:30:00+05:30", resourceId: 2 },
    });
  });

  it("leaves the resource out when none is chosen, so the API uses the first staff member", () => {
    expect(prepareAction("CONFIRM", { ...FORM, resourceId: "" })).toEqual({ ok: true, body: { start: "2026-11-26T11:00:00+05:30" } });
  });

  it("asks for a date and a time when either is missing or is not one", () => {
    for (const bad of [{ date: "" }, { time: "" }, { date: "26/11/2026" }, { time: "25:00" }]) {
      expect(prepareAction("CONFIRM", { ...FORM, ...bad }), JSON.stringify(bad)).toEqual({ ok: false, errors: { start: "Choose a date and a time." } });
    }
  });

  it("sends the reason, trimmed, for a rejection and a cancellation", () => {
    expect(prepareAction("REJECT", { ...FORM, reason: "  Fully booked that afternoon  " })).toEqual({ ok: true, body: { reason: "Fully booked that afternoon" } });
    expect(prepareAction("CANCEL", { ...FORM, reason: "Customer called" })).toEqual({ ok: true, body: { reason: "Customer called" } });
  });

  it("asks for a reason that is blank, and holds it to what the API takes", () => {
    for (const action of ["REJECT", "CANCEL"] as const) {
      expect(prepareAction(action, { ...FORM, reason: "   " }), action).toEqual({ ok: false, errors: { reason: "Give a reason." } });
      expect(prepareAction(action, { ...FORM, reason: "x".repeat(501) }), action).toEqual({ ok: false, errors: { reason: "Use 500 characters or fewer." } });
      expect(prepareAction(action, { ...FORM, reason: "x".repeat(500) }).ok, action).toBe(true);
    }
  });

  it("asks for nothing to mark an appointment completed, and does not send the time or a reason", () => {
    expect(prepareAction("COMPLETE", { date: "", time: "", resourceId: "", reason: "" })).toEqual({ ok: true, body: {} });
  });

  it("does not read a reason for a confirmation, nor a time for a rejection", () => {
    expect(prepareAction("CONFIRM", { ...FORM, reason: "x".repeat(900) }).ok).toBe(true);
    expect(prepareAction("REJECT", { ...FORM, date: "", time: "", reason: "No" }).ok).toBe(true);
  });
});

describe("sendAppointmentAction", () => {
  it("posts the body to the action's endpoint and says it worked", async () => {
    const send = vi.fn<Send>(async () => ({ ok: true, status: 200, data: {} }));

    const result = await sendAppointmentAction(17, "CONFIRM", { start: "2026-11-26T11:00:00+05:30", resourceId: 1 }, send);

    expect(send).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledWith("POST", "/admin/appointments/17/confirm", { start: "2026-11-26T11:00:00+05:30", resourceId: 1 });
    expect(result).toEqual({ ok: true });
  });

  it("gives back the API's own words, flagged as a clash, when the time is taken (rule R3)", async () => {
    const message = "Owner / therapist is already booked from 15:30 to 16:30 (BKG-000012, Nimali Perera).";
    const send = vi.fn<Send>(async () => refusal(409, "APPOINTMENT_CLASH", message));

    expect(await sendAppointmentAction(17, "CONFIRM", {}, send)).toEqual({ ok: false, message, clash: true, sessionEnded: false, fieldErrors: {} });
  });

  it("gives back the API's own words for any other refusal, and does not call it a clash", async () => {
    const send = vi.fn<Send>(async () => refusal(409, "INVALID_STATUS_TRANSITION", "An appointment that is rejected cannot be confirmed."));

    expect(await sendAppointmentAction(17, "CONFIRM", {}, send)).toEqual({
      ok: false,
      message: "An appointment that is rejected cannot be confirmed.",
      clash: false,
      sessionEnded: false,
      fieldErrors: {},
    });
  });

  it("puts the API's problems with the time, the resource and the reason next to those fields", async () => {
    const send = vi.fn<Send>(async () =>
      refusal(400, "VALIDATION_FAILED", "Some values are not valid.", [
        { field: "start", message: "Choose a time in the future." },
        { field: "resourceId", message: "Choose an active staff member or room." },
        { field: "reason", message: "Give a reason." },
      ]),
    );

    expect(await sendAppointmentAction(17, "CONFIRM", {}, send)).toEqual({
      ok: false,
      message: "Some values are not valid.",
      clash: false,
      sessionEnded: false,
      fieldErrors: { start: "Choose a time in the future.", resourceId: "Choose an active staff member or room.", reason: "Give a reason." },
    });
  });

  it("says the login has ended, and flags it, for a 401 or a 403", async () => {
    for (const status of [401, 403]) {
      const send = vi.fn<Send>(async () => refusal(status, "UNAUTHENTICATED", "x"));

      expect(await sendAppointmentAction(17, "COMPLETE", {}, send), String(status)).toEqual({
        ok: false,
        message: "Your login has ended. Sign in again.",
        clash: false,
        sessionEnded: true,
        fieldErrors: {},
      });
    }
  });

  it("says it could not be reached, in the client's own words, when the network fails", async () => {
    const send = vi.fn<Send>(async () => refusal(0, "NETWORK_ERROR", "We could not reach the server. Check your connection and try again."));

    expect(await sendAppointmentAction(17, "COMPLETE", {}, send)).toMatchObject({
      ok: false,
      message: "We could not reach the server. Check your connection and try again.",
      sessionEnded: false,
    });
  });

  it("sends each action to its own endpoint", async () => {
    const actions: AppointmentAction[] = ["CONFIRM", "REJECT", "RESCHEDULE", "CANCEL", "COMPLETE"];
    for (const action of actions) {
      const send = vi.fn<Send>(async () => ({ ok: true, status: 200, data: {} }));
      await sendAppointmentAction(5, action, {}, send);
      expect(send.mock.calls[0][1], action).toBe(`/admin/appointments/5/${action.toLowerCase()}`);
    }
  });

  it("uses the browser's own request when none is handed in, with the CSRF token a write needs", async () => {
    const fetchMock = vi.fn(async (...request: [string, RequestInit?]) => {
      expect(request).toHaveLength(2);
      return Response.json({ code: "NOT_FOUND", message: "No such appointment.", fieldErrors: [] }, { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("document", { cookie: "XSRF-TOKEN=the-token" });
    try {
      const result = await sendAppointmentAction(17, "COMPLETE", {});

      expect(result).toMatchObject({ ok: false, message: "No such appointment." });
      expect(fetchMock.mock.calls[0][0]).toContain("/api/v1/admin/appointments/17/complete");
      expect(fetchMock.mock.calls[0][1]?.method).toBe("POST");
      expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)["X-XSRF-TOKEN"]).toBe("the-token");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
