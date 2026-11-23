import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ActionDialogView, ConfirmDialogView, DialogView } from "@/components/ui/dialog";
import { findAll } from "@/lib/test-tree";

// The dialog of the v2 design (DS-v2-Components.dc.html, "Overlays"): a glass panel over a dimmed, blurred page. It scales from 0.96
// and fades in over 320 ms, and closing reverses it. It is a native dialog, so the browser keeps the keyboard inside it, closes it on
// Escape and makes the page behind it inert.
describe("DialogView", () => {
  const props = (onClose = () => {}) => ({
    titleId: "t",
    dialogRef: createRef<HTMLDialogElement>(),
    title: "Cancel this order?",
    onClose,
    children: <p>the words</p>,
  });
  const view = (onClose = () => {}) => <DialogView {...props(onClose)} />;

  it("is a native dialog named by its title, with its content inside", () => {
    const html = renderToStaticMarkup(view());

    expect(html).toContain("<dialog");
    expect(html).toContain('aria-labelledby="t"');
    expect(html).toMatch(/<h2 id="t"[^>]*>Cancel this order\?<\/h2>/);
    expect(html).toContain("the words");
  });

  it("is glass with a 16 px corner, 460 px wide at the most, and pops in and out", () => {
    const html = renderToStaticMarkup(view());

    expect(html).toContain("glass-dialog");
    expect(html).toContain("rounded-glass");
    expect(html).toContain("dialog-pop");
    expect(html).toContain("w-[min(460px,calc(100%-48px))]");
  });

  it("has a title in the third heading size and 28 px of padding", () => {
    const html = renderToStaticMarkup(view());

    expect(html).toMatch(/<h2[^>]*t-h3/);
    expect(html).toContain("p-7");
  });

  it("has a close button that is named, 44 px, round and has the one focus ring", () => {
    const html = renderToStaticMarkup(view());

    expect(html).toMatch(/<button[^>]*aria-label="Close"/);
    expect(html).toContain("size-11");
    expect(html).toContain("rounded-pill");
    expect(html).toContain("focus-visible:focus-ring");
  });

  it("closes from its close button, from the browser closing it, and from a click on the dimmed area only", () => {
    const onClose = vi.fn();
    const tree = DialogView(props(onClose));

    const dialog = findAll(tree, (element) => element.type === "dialog")[0];
    const close = findAll(tree, (element) => element.props["aria-label"] === "Close")[0];

    (close.props.onClick as () => void)();
    (dialog.props.onClose as () => void)();
    expect(onClose).toHaveBeenCalledTimes(2);

    const click = dialog.props.onClick as (event: { target: unknown; currentTarget: unknown }) => void;
    const inside = {};
    const outside = {};
    click({ target: inside, currentTarget: outside });
    expect(onClose).toHaveBeenCalledTimes(2);
    click({ target: outside, currentTarget: outside });
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});

describe("ActionDialogView", () => {
  type Props = Parameters<typeof ActionDialogView>[0];

  function props(overrides: Partial<Props> = {}): Props {
    return {
      titleId: "t",
      dialogRef: createRef<HTMLDialogElement>(),
      title: "Confirm this appointment",
      body: "Choose when it happens.",
      confirmLabel: "Confirm appointment",
      keepLabel: "Cancel",
      tone: "ink",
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

  it("has the words and the fields of the move in it", () => {
    const html = view();

    expect(html).toContain("Confirm this appointment");
    expect(html).toMatch(/<p[^>]*t-body[^>]*text-ink-2[^>]*>Choose when it happens\./);
    expect(html).toContain("the fields");
  });

  it("has a quiet button to back out and an ink one that does it, both 44 px high and fully round", () => {
    const html = view();

    expect(html).toMatch(/<button[^>]*border-line-2[^>]*>Cancel<\/button>/);
    expect(html).toMatch(/<button[^>]*bg-ink[^>]*>Confirm appointment<\/button>/);
    expect(html.match(/h-action/g)).toHaveLength(2);
    expect(html.match(/rounded-pill/g)!.length).toBeGreaterThanOrEqual(2);
  });

  it("draws a move that says no with a clay button", () => {
    expect(view({ tone: "clay" })).toMatch(/<button[^>]*bg-clay[^>]*>Confirm appointment<\/button>/);
  });

  it("holds both buttons while the move is on its way, and says it is saving", () => {
    const html = view({ busy: true });

    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Saving…");
    expect(html.match(/disabled=""/g)).toHaveLength(2);
  });

  it("shows the API's clash warning (rule R3) in a clay box that says the time is taken, with the API's words, and what to do", () => {
    const html = view({ clash: "Dr Ayesha is already booked from 11:00 to 12:00." });

    expect(html).toMatch(/role="alert"[^>]*bg-clay-tint/);
    expect(html).toMatch(/<strong class="font-semibold">That time is already taken\.<\/strong>/);
    expect(html).toContain("Dr Ayesha is already booked from 11:00 to 12:00.");
    expect(html).toContain("Pick another time, or another staff member or room.");
  });

  it("draws the clash box under the fields, so the field that caused it is above it", () => {
    const html = view({ clash: "Taken." });

    expect(html.indexOf("the fields")).toBeLessThan(html.indexOf("That time is already taken."));
  });

  it("puts a round icon before the title and the words under it, when it has an icon (the dashboard's dialogs)", () => {
    const html = view({ icon: "tick" });

    expect(html).toMatch(/<span class="[^"]*size-\[38px\][^"]*bg-ink[^"]*">/);
    expect(html.indexOf("size-[38px]")).toBeLessThan(html.indexOf("Confirm this appointment"));
    expect(html.indexOf("Confirm this appointment")).toBeLessThan(html.indexOf("Choose when it happens."));
    expect(html).toMatch(/<p class="mt-\[7px\][^"]*">Choose when it happens\./);
  });

  it("draws the icon of a move that says no in clay, and has none by default", () => {
    expect(view({ icon: "cross", tone: "clay" })).toMatch(/size-\[38px\][^"]*bg-clay/);
    expect(view({ icon: "clock" })).toContain("M12 8.4V12l2.6 1.8");
    expect(view()).not.toContain("size-[38px]");
  });

  it("has a card for recording a payment, drawn in ink like the document of an invoice", () => {
    const html = view({ icon: "card" });

    expect(html).toContain("M4.5 8h15v9h-15z");
    expect(html).toContain("M4.5 11h15");
    expect(html).toMatch(/size-\[38px\][^"]*bg-ink/);
    expect(html).not.toContain("M7 4.5h7l4 4v11H7z");
  });

  it("has a ledger for the Raw materials dialogs, drawn in ink", () => {
    const html = view({ icon: "ledger" });

    expect(html).toContain("M7 5.5h10v13H7z");
    expect(html).toContain("M7 14.5h10");
    expect(html).toMatch(/size-\[38px\][^"]*bg-ink/);
  });

  it("is 460 px wide at the most, and 480, 520 or 620 when the form is wide (the Raw materials board), every width written whole", () => {
    expect(view()).toContain("w-[min(460px,calc(100%-48px))]");
    expect(view({ width: 480 })).toContain("w-[min(480px,calc(100%-48px))]");
    expect(view({ width: 520 })).toContain("w-[min(520px,calc(100%-48px))]");
    expect(view({ width: 620 })).toContain("w-[min(620px,calc(100%-48px))]");
    expect(view({ width: 520 })).not.toContain("460px");
  });

  it("shows a note in a grey box, not a clay one, when the move can be taken back", () => {
    const html = view({ warn: "It appears in Stock movements.", warnTone: "grey" });

    expect(html).toMatch(/<div class="[^"]*bg-paper-3 text-ink-2[^"]*">It appears in Stock movements\.<\/div>/);
    expect(html).not.toContain("bg-clay-tint");
  });

  it("shows a warning for a move that cannot be undone, in a clay box under the fields", () => {
    const html = view({ warn: "Cancelling cannot be undone." });

    expect(html).toMatch(/<div class="[^"]*bg-clay-tint[^"]*text-clay[^"]*">Cancelling cannot be undone\.<\/div>/);
    expect(view()).not.toContain("cannot be undone");
  });

  it("shows any other refusal in the API's own words", () => {
    const html = view({ error: "The appointment is not Requested." });

    expect(html).toMatch(/<p role="alert"[^>]*text-clay[^>]*>The appointment is not Requested\./);
  });

  it("runs the right handler from each button", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const tree = ActionDialogView(props({ onConfirm, onCancel }));
    const buttons = findAll(tree, (element) => element.type === "button" && typeof element.props.onClick === "function");

    for (const button of buttons.filter((b) => b.props.children === "Confirm appointment")) (button.props.onClick as () => void)();
    for (const button of buttons.filter((b) => b.props.children === "Cancel")) (button.props.onClick as () => void)();

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe("ConfirmDialogView", () => {
  it("backs out with a quiet button and does it with a clay one, because it cannot be undone", () => {
    const html = renderToStaticMarkup(
      <ConfirmDialogView
        titleId="t"
        dialogRef={createRef<HTMLDialogElement>()}
        title="Cancel this order?"
        confirmLabel="Cancel order"
        keepLabel="Keep the order"
        onConfirm={() => {}}
        onCancel={() => {}}
      >
        This cannot be undone.
      </ConfirmDialogView>,
    );

    expect(html).toContain("Cancel this order?");
    expect(html).toContain("This cannot be undone.");
    expect(html).toMatch(/<button[^>]*border-line-2[^>]*>Keep the order<\/button>/);
    expect(html).toMatch(/<button[^>]*bg-clay[^>]*>Cancel order<\/button>/);
  });
});
