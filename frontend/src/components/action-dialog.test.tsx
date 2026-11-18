import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ActionDialogView } from "@/components/action-dialog";
import { findAll } from "@/lib/test-tree";

type Props = Parameters<typeof ActionDialogView>[0];

function props(overrides: Partial<Props> = {}): Props {
  return {
    titleId: "t",
    dialogRef: createRef<HTMLDialogElement>(),
    title: "Confirm this appointment",
    body: "Choose when it happens.",
    confirmLabel: "Confirm appointment",
    keepLabel: "Cancel",
    tone: "dark",
    busy: false,
    clash: null,
    error: null,
    onConfirm: () => {},
    onCancel: () => {},
    children: <p>the fields</p>,
    ...overrides,
  };
}

const view = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<ActionDialogView {...props(overrides)} />);

// The designs' dialog, with the fields of the move in it: a title in the display face, a few words, the fields, a quiet button
// to back out and the one that does it. Confirm's clash warning is the clay box the design draws.
describe("ActionDialogView", () => {
  it("is a dialog named by its title, with the words and the fields in it", () => {
    const html = view();

    expect(html).toContain("<dialog");
    expect(html).toContain('aria-labelledby="t"');
    expect(html).toContain('id="t"');
    expect(html).toContain("Confirm this appointment");
    expect(html).toContain("Choose when it happens.");
    expect(html).toContain("the fields");
  });

  it("has a quiet button to back out and a dark one that does it", () => {
    const html = view();

    expect(html).toContain(">Cancel<");
    expect(html).toContain(">Confirm appointment<");
    expect(html).toContain("bg-espresso-900");
    expect(html).not.toContain("bg-clay-500");
  });

  it("draws the moves that say no in clay", () => {
    const html = view({ tone: "clay", confirmLabel: "Reject request" });

    expect(html).toContain("bg-clay-500");
    expect(html).toContain(">Reject request<");
  });

  it("shows the clash warning in the design's clay box, with the API's own words", () => {
    const html = view({ clash: "Owner / therapist is already booked from 15:30 to 16:30 (BKG-000012, Nimali Perera)." });

    expect(html).toContain("Owner / therapist is already booked from 15:30 to 16:30 (BKG-000012, Nimali Perera).");
    expect(html).toContain("Choose another time or resource.");
    expect(html).toContain("border-clay-500/45");
    expect(html).toContain('role="alert"');
  });

  it("shows any other refusal as a line of clay text, not as the clash box", () => {
    const html = view({ error: "An appointment that is rejected cannot be confirmed." });

    expect(html).toContain("An appointment that is rejected cannot be confirmed.");
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("Choose another time or resource.");
    expect(html).not.toContain("border-clay-500/45");
  });

  it("shows neither when nothing is wrong", () => {
    const html = view();

    expect(html).not.toContain('role="alert"');
  });

  it("holds both buttons and says it is saving while the move is on its way", () => {
    const html = view({ busy: true });

    expect(html.match(/<button[^>]*\sdisabled=""/g)).toHaveLength(2);
    expect(html).toContain("Saving…");
    expect(html).not.toContain(">Confirm appointment<");
    expect(html).toContain('aria-busy="true"');
  });

  it("leaves the buttons free to press when nothing is being sent", () => {
    expect(view()).not.toMatch(/<button[^>]*\sdisabled=""/);
  });
});

function handlers() {
  const calls: string[] = [];
  const tree = ActionDialogView(props({ onConfirm: () => calls.push("confirm"), onCancel: () => calls.push("cancel") }));
  const dialog = findAll(tree, (element) => element.type === "dialog")[0];
  const buttons = findAll(tree, (element) => element.type === "button");
  return { calls, dialog, buttons };
}

describe("ActionDialogView handlers", () => {
  it("backs out from the quiet button, and does it from the dark one", () => {
    const { calls, buttons } = handlers();

    (buttons[0].props.onClick as () => void)();
    (buttons[1].props.onClick as () => void)();

    expect(calls).toEqual(["cancel", "confirm"]);
  });

  it("backs out when the browser closes it (Escape) or the dimmed area around it is pressed, but not when its content is", () => {
    const { calls, dialog } = handlers();
    const dim = {};
    const click = dialog.props.onClick as (event: { target: unknown; currentTarget: unknown }) => void;

    (dialog.props.onClose as () => void)();
    click({ target: dim, currentTarget: dim });
    click({ target: {}, currentTarget: dim });

    expect(calls).toEqual(["cancel", "cancel"]);
  });

  it("marks both buttons disabled while the move is on its way, so a second press cannot send it twice", () => {
    const tree = ActionDialogView(props({ busy: true }));
    const buttons = findAll(tree, (element) => element.type === "button");

    expect(buttons).toHaveLength(2);
    expect(buttons.every((button) => button.props.disabled === true)).toBe(true);
  });
});
