import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ActionDialog } from "@/components/action-dialog";
import { AppointmentActionsView } from "@/components/appointment-actions";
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
    actions: ["CONFIRM", "REJECT", "CANCEL"],
    open: null,
    form: FORM,
    errors: {},
    resources: RESOURCES,
    busy: false,
    clash: null,
    error: null,
    message: null,
    whatsAppHref: "https://wa.me/94771234567?text=hello",
    onOpen: () => {},
    onClose: () => {},
    onField: () => {},
    onConfirm: () => {},
    ...overrides,
  };
}

const view = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<AppointmentActionsView {...props(overrides)} />);

// The owner's buttons on an appointment, built from what the API says it may do next (`actions`), and the dialog each one opens.
describe("AppointmentActionsView, the buttons", () => {
  it("shows exactly the API's actions, in the design's order and words", () => {
    const html = view({ actions: ["CANCEL", "COMPLETE", "RESCHEDULE"] });

    expect(html.indexOf(">Reschedule<")).toBeGreaterThan(-1);
    expect(html.indexOf(">Reschedule<")).toBeLessThan(html.indexOf(">Mark completed<"));
    expect(html.indexOf(">Mark completed<")).toBeLessThan(html.indexOf(">Cancel<"));
    expect(html).not.toContain(">Confirm<");
    expect(html).not.toContain(">Reject<");
  });

  it("draws Confirm dark, Reject and Cancel in clay, and the others as outlines", () => {
    const html = view({ actions: ["CONFIRM", "RESCHEDULE", "REJECT"] });

    expect(html).toMatch(/bg-espresso-900[^>]*>Confirm</);
    expect(html).toMatch(/text-clay-700[^>]*>Reject</);
    expect(html).toMatch(/border-espresso-900\/25[^>]*>Reschedule</);
  });

  it("shows no move for a finished appointment, and still offers the WhatsApp chat", () => {
    const html = view({ actions: [] });

    expect(html).not.toContain("<button");
    expect(html).toContain("Message on WhatsApp");
  });

  it("offers a pre-filled WhatsApp chat in a new tab, because the website sends the customer nothing", () => {
    const html = view();

    expect(html).toContain('href="https://wa.me/94771234567?text=hello"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("offers no chat for a phone it cannot build one for", () => {
    expect(view({ whatsAppHref: null })).not.toContain("Message on WhatsApp");
  });

  it("says what happened after a move worked", () => {
    expect(view({ message: "Appointment confirmed" })).toContain("Appointment confirmed");
    expect(view()).not.toContain('role="status"');
  });

  it("holds every button while a move is on its way", () => {
    const html = view({ busy: true });

    expect(html.match(/<button[^>]*\sdisabled=""/g)).toHaveLength(3);
  });

  it("draws no dialog until a move is chosen", () => {
    expect(view()).not.toContain("<dialog");
  });
});

describe("AppointmentActionsView, the dialogs", () => {
  it("asks for a date, a time and a staff member or room to confirm, with the owner's choices filled in", () => {
    const html = view({ open: "CONFIRM" });

    expect(html).toContain("Confirm this appointment");
    expect(html).toContain("Confirm appointment");
    expect(html).toMatch(/type="date"[^>]*value="2026-11-14"/);
    expect(html).toMatch(/type="time"[^>]*value="11:00"/);
    expect(html).toContain("Staff or room");
    expect(html).toContain("Owner / therapist (staff)");
    expect(html).toContain("Treatment room (room)");
    expect(html).toMatch(/<option value="1" selected="">/);
    expect(html).not.toContain("Reason");
  });

  it("words the rescheduling fields as the design does and keeps the appointment Confirmed", () => {
    const html = view({ open: "RESCHEDULE", actions: ["RESCHEDULE"] });

    expect(html).toContain("New date");
    expect(html).toContain("New time");
    expect(html).toContain("stays Confirmed");
    expect(html).toContain("Save new time");
  });

  it("asks for a reason to reject, in clay", () => {
    const html = view({ open: "REJECT", form: { ...FORM, reason: "Fully booked" } });

    expect(html).toContain("Reject this request");
    expect(html).toContain("Reason");
    expect(html).toContain(">Fully booked</textarea>");
    expect(html).toContain("bg-clay-500");
    expect(html).not.toContain('type="date"');
    expect(html).not.toContain("Staff or room");
  });

  it("asks for a required reason to cancel, and calls its back-out button Keep appointment so Cancel is not both", () => {
    const html = view({ open: "CANCEL" });

    expect(html).toContain("Cancel this appointment");
    expect(html).toContain("Reason (required)");
    expect(html).toContain(">Keep appointment<");
    expect(html).toContain(">Cancel appointment<");
  });

  it("asks for nothing to mark completed", () => {
    const html = view({ open: "COMPLETE", actions: ["COMPLETE"] });

    expect(html).toContain("Mark as completed");
    expect(html).toContain("This closes the appointment.");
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

  it("passes the clash warning and any other refusal on to the dialog", () => {
    const html = view({ open: "CONFIRM", clash: "Owner / therapist is already booked from 15:30 to 16:30 (BKG-000012, Nimali Perera)." });

    expect(html).toContain("is already booked from 15:30 to 16:30");
    expect(html).toContain("Choose another time or resource.");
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
