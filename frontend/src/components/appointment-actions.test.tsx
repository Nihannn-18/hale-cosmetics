import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AppointmentActionsView } from "@/components/appointment-actions";
import { ActionDialog } from "@/components/ui/dialog";
import type { AdminResource } from "@/lib/admin-appointments";
import type { ActionForm } from "@/lib/appointment-actions";
import { findAll } from "@/lib/test-tree";

const RESOURCES: AdminResource[] = [
  { id: 1, name: "Owner / therapist", type: "STAFF" },
  { id: 2, name: "Treatment room", type: "ROOM" },
];
const FORM: ActionForm = { date: "2026-11-14", time: "11:00", resourceId: "1", reason: "" };

type Props = Parameters<typeof AppointmentActionsView>[0];

function props(overrides: Partial<Props> = {}): Props {
  return {
    status: "REQUESTED",
    actions: ["CONFIRM", "REJECT", "CANCEL"],
    open: null,
    form: FORM,
    errors: {},
    resources: RESOURCES,
    busy: false,
    clash: null,
    error: null,
    notice: { message: "", visible: false },
    onOpen: () => {},
    onClose: () => {},
    onField: () => {},
    onConfirm: () => {},
    ...overrides,
  };
}

const view = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<AppointmentActionsView {...props(overrides)} />);

// The owner's buttons on an appointment (Admin-v2-Core, "What you can do"), built from what the API says it may do next (`actions`),
// and the dialog each one opens.
describe("AppointmentActionsView, the buttons", () => {
  it("shows exactly the API's actions, in the design's order and the board's words", () => {
    const html = view({ status: "CONFIRMED", actions: ["CANCEL", "COMPLETE", "RESCHEDULE"] });

    expect(html.indexOf(">Reschedule<")).toBeGreaterThan(-1);
    expect(html.indexOf(">Reschedule<")).toBeLessThan(html.indexOf(">Mark as completed<"));
    expect(html.indexOf(">Mark as completed<")).toBeLessThan(html.indexOf(">Cancel this appointment<"));
    expect(html).not.toContain(">Confirm this appointment<");
    expect(html).not.toContain(">Reject this request<");
  });

  it("draws the first move of the status dark and the others white with a hairline, all 44 px high and full width", () => {
    const html = view({ actions: ["CONFIRM", "REJECT", "CANCEL"] });

    expect(html).toMatch(/<button[^>]*class="[^"]*bg-ink text-paper[^"]*"[^>]*>Confirm this appointment</);
    expect(html).toMatch(/<button[^>]*class="[^"]*border border-line-1 bg-paper[^"]*"[^>]*>Reject this request</);
    expect(html).toMatch(/<button[^>]*class="[^"]*border border-line-1 bg-paper[^"]*"[^>]*>Cancel this appointment</);
    expect(html.match(/h-action w-full/g)).toHaveLength(3);
    expect(view({ status: "CONFIRMED", actions: ["RESCHEDULE", "COMPLETE", "CANCEL"] })).toMatch(/bg-ink text-paper[^"]*"[^>]*>Reschedule</);
  });

  it("says a finished appointment is finished, with no buttons", () => {
    const html = view({ status: "COMPLETED", actions: [] });

    expect(html).not.toContain("<button");
    expect(html).toContain("This appointment is completed. Nothing more can be done to it from here.");
    expect(html).toContain("The record stays here for your own reference.");
  });

  it("explains under the buttons what they do, without saying the customer is told", () => {
    expect(view({ status: "REQUESTED" })).toContain("Confirming makes this a booking. The website sends the customer nothing: tell them with Message on WhatsApp.");
    expect(view({ status: "CONFIRMED", actions: ["RESCHEDULE"] })).toContain("Rescheduling keeps the appointment Confirmed.");
  });

  it("offers no WhatsApp link of its own: it is on the customer's card", () => {
    expect(view()).not.toContain("wa.me");
    expect(view()).not.toContain("Message on WhatsApp</a>");
  });

  it("carries the notice that says a move worked, hidden until it is shown, in the dashboard's top centre", () => {
    const hidden = view();
    const shown = view({ notice: { message: "Appointment confirmed", visible: true } });

    expect(hidden).toContain("glass-app");
    expect(hidden).toContain("left-1/2");
    expect(hidden).toContain("opacity-0");
    expect(shown).toContain("Appointment confirmed");
    expect(shown).toContain("opacity-100");
  });

  it("holds every button while a move is on its way", () => {
    const html = view({ busy: true });

    expect(html.match(/<button[^>]*disabled=""/g)).toHaveLength(3);
  });

  it("draws no dialog until a move is chosen", () => {
    expect(view()).not.toContain("<dialog");
  });
});

describe("AppointmentActionsView, the dialogs", () => {
  it("asks for a day, a time and a staff member or room to confirm, with the owner's choices filled in", () => {
    const html = view({ open: "CONFIRM" });

    expect(html).toContain("Confirm this appointment");
    expect(html).toContain(">Confirm it<");
    expect(html).toContain(">Leave it<");
    expect(html).toContain(">Day<");
    expect(html).toContain(">Time<");
    expect(html).toMatch(/type="date"[^>]*value="2026-11-14"/);
    expect(html).toMatch(/type="time"[^>]*value="11:00"/);
    expect(html).toContain("Staff or room");
    expect(html).toContain("Owner / therapist (staff)");
    expect(html).toContain("Treatment room (room)");
    expect(html).toMatch(/<option value="1" selected="">/);
    expect(html).toContain("The clash check runs against whichever you pick.");
    expect(html).not.toContain("Why, for your own records");
  });

  it("puts the day and the time side by side from 420 px, as the board does", () => {
    expect(view({ open: "CONFIRM" })).toContain("min-[420px]:grid-cols-2");
  });

  it("gives the dialog a round icon of its own: a tick to confirm, a clock to reschedule, a cross for a move that says no", () => {
    expect(view({ open: "CONFIRM" })).toContain("M5 12.5 10 17.5 19 7");
    expect(view({ open: "RESCHEDULE", status: "CONFIRMED", actions: ["RESCHEDULE"] })).toContain("M12 8.4V12l2.6 1.8");
    expect(view({ open: "CANCEL" })).toMatch(/size-\[38px\][^"]*bg-clay/);
  });

  it("words rescheduling as the board does and keeps the appointment Confirmed", () => {
    const html = view({ open: "RESCHEDULE", status: "CONFIRMED", actions: ["RESCHEDULE"] });

    expect(html).toContain("The status stays Confirmed and nothing is sent");
    expect(html).toContain(">Move it<");
    expect(html).toContain(">Day<");
  });

  it("asks for a reason to reject, in clay, and warns that it cannot be reopened", () => {
    const html = view({ open: "REJECT", form: { ...FORM, reason: "Fully booked" } });

    expect(html).toContain("Reject this request");
    expect(html).toContain("Why, for your own records");
    expect(html).toContain(">Fully booked</textarea>");
    expect(html).toMatch(/<button[^>]*bg-clay[^>]*>Reject it<\/button>/);
    expect(html).toContain("A rejected request cannot be reopened. The customer would have to send a new one.");
    expect(html).not.toContain('type="date"');
    expect(html).not.toContain("Staff or room");
  });

  it("asks for a required reason to cancel, and leaves Cancel for the move alone: the way out is Leave it", () => {
    const html = view({ open: "CANCEL" });

    expect(html).toContain("Cancel this appointment");
    expect(html).toContain("Why, for your own records (required)");
    expect(html).toContain(">Leave it<");
    expect(html).toContain(">Cancel it<");
    expect(html).toContain("Cancelling cannot be undone.");
  });

  it("asks for nothing to mark completed", () => {
    const html = view({ open: "COMPLETE", status: "CONFIRMED", actions: ["COMPLETE"] });

    expect(html).toContain("Mark as completed");
    expect(html).toContain("Use this once the appointment has happened. This closes it.");
    expect(html).toContain(">Mark it completed<");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("<textarea");
    expect(html).not.toContain("<select");
  });

  it("shows what is wrong with each field next to it", () => {
    const html = view({ open: "CONFIRM", errors: { start: "Choose a date and a time.", resourceId: "Choose an active staff member or room." } });

    expect(html).toContain("Choose a date and a time.");
    expect(html).toContain("Choose an active staff member or room.");
    expect(view({ open: "REJECT", errors: { reason: "Give a reason." } })).toContain("Give a reason.");
  });

  it("passes the clash warning (rule R3) on to the dialog and turns the time's label and line clay, as the board does", () => {
    const html = view({ open: "CONFIRM", clash: "Owner / therapist is already booked from 15:30 to 16:30 (BKG-000012, Nimali Perera)." });

    expect(html).toContain("That time is already taken.");
    expect(html).toContain("is already booked from 15:30 to 16:30");
    expect(html).toMatch(/<label for="time"[^>]*text-clay/);
    expect(html).toMatch(/<input id="time"[^>]*aria-invalid="true"/);
    expect(view({ open: "CONFIRM" })).not.toMatch(/<label for="time"[^>]*text-clay/);
    expect(view({ open: "CONFIRM", error: "Something went wrong." })).toContain("Something went wrong.");
  });

  it("copes with no resources to choose from, and lets the API use its default", () => {
    const html = view({ open: "CONFIRM", resources: [], form: { ...FORM, resourceId: "" } });

    expect(html).toContain("Confirm this appointment");
    expect(html).not.toContain("Staff or room");
  });
});

function tree(overrides: Partial<Props> = {}) {
  return AppointmentActionsView(props(overrides));
}

// The dialog's fields are drawn by a part of their own, which findAll does not open by itself: call it, as React would.
function fieldsOf(root: ReactNode): ReactNode {
  const element = findAll(root, (candidate) => typeof candidate.type === "function" && (candidate.type as { name: string }).name === "Fields")[0];
  return (element.type as (properties: unknown) => ReactNode)(element.props);
}

describe("AppointmentActionsView handlers", () => {
  it("opens the dialog of the button that was pressed", () => {
    const onOpen = vi.fn();
    const buttons = findAll(tree({ onOpen }), (element) => element.type === "button");

    for (const button of buttons) (button.props.onClick as () => void)();

    expect(onOpen.mock.calls.map((call) => call[0])).toEqual(["CONFIRM", "REJECT", "CANCEL"]);
  });

  it("confirms and backs out from the dialog", () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    const dialog = findAll(tree({ open: "REJECT", onConfirm, onClose }), (element) => element.type === ActionDialog)[0];

    (dialog.props.onConfirm as () => void)();
    (dialog.props.onCancel as () => void)();

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
    expect(dialog.props.open).toBe(true);
  });

  it("hands the dialog the board's words, icon, warning and back-out for the move", () => {
    const dialog = findAll(tree({ open: "CANCEL" }), (element) => element.type === ActionDialog)[0];

    expect(dialog.props).toMatchObject({ title: "Cancel this appointment", confirmLabel: "Cancel it", keepLabel: "Leave it", tone: "clay", icon: "cross", warn: "Cancelling cannot be undone." });
  });

  it("passes what is typed in each field to the page under that field's name", () => {
    const onField = vi.fn();
    const field = (name: string) => findAll(fieldsOf(tree({ open: "CONFIRM", onField })), (element) => element.props.name === name)[0];
    const type = (name: string, value: string) => (field(name).props.onChange as (event: { target: { value: string } }) => void)({ target: { value } });

    type("date", "2026-11-15");
    type("time", "14:30");
    type("resourceId", "2");

    expect(onField.mock.calls).toEqual([["date", "2026-11-15"], ["time", "14:30"], ["resourceId", "2"]]);
  });

  it("passes the reason to the page", () => {
    const onField = vi.fn();
    const reason = findAll(fieldsOf(tree({ open: "REJECT", onField })), (element) => element.props.name === "reason")[0];

    (reason.props.onChange as (event: { target: { value: string } }) => void)({ target: { value: "Fully booked" } });

    expect(onField).toHaveBeenCalledWith("reason", "Fully booked");
  });
});
