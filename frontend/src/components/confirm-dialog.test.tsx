import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ConfirmDialog, ConfirmDialogView } from "@/components/confirm-dialog";

type Element = ReactElement<Record<string, unknown>>;

function findAll(node: ReactNode, matches: (element: Element) => boolean, found: Element[] = []): Element[] {
  if (Array.isArray(node)) {
    node.forEach((child) => findAll(child, matches, found));
  } else if (node && typeof node === "object" && "props" in node) {
    const element = node as Element;
    if (matches(element)) found.push(element);
    findAll(element.props.children as ReactNode, matches, found);
  }
  return found;
}

const props = {
  open: false,
  title: "Cancel this order",
  confirmLabel: "Cancel order",
  keepLabel: "Keep order",
  onConfirm: () => {},
  onCancel: () => {},
};

// The part of the dialog that has no hooks, so its handlers can be read without a browser.
const view = (overrides: Partial<typeof props> = {}) =>
  ConfirmDialogView({ ...props, ...overrides, titleId: "title", dialogRef: { current: null }, children: "Words." });

// The designs' confirmation dialog: a title, a few words, and a quiet button to back out next to the clay one that does it.
describe("ConfirmDialog", () => {
  it("shows its title, what it says, and both buttons", () => {
    const html = renderToStaticMarkup(<ConfirmDialog {...props}>This cannot be undone.</ConfirmDialog>);

    expect(html).toContain("Cancel this order");
    expect(html).toContain("This cannot be undone.");
    expect(html).toContain(">Keep order<");
    expect(html).toContain(">Cancel order<");
  });

  it("is a native dialog named by its title", () => {
    const html = renderToStaticMarkup(<ConfirmDialog {...props}>Words.</ConfirmDialog>);

    expect(html).toMatch(/<dialog[^>]*aria-labelledby="([^"]+)"/);
    const id = /aria-labelledby="([^"]+)"/.exec(html)?.[1] as string;
    expect(html).toContain(`id="${id}"`);
  });

  it("draws the confirming button in clay, as the designs draw a button that cannot be undone", () => {
    const html = renderToStaticMarkup(<ConfirmDialog {...props}>Words.</ConfirmDialog>);

    expect(html).toMatch(/<button[^>]*bg-clay-500[^>]*>Cancel order</);
    expect(html).not.toMatch(/<button[^>]*bg-clay-500[^>]*>Keep order</);
  });

  it("gives the keep button the quiet outline look", () => {
    const html = renderToStaticMarkup(<ConfirmDialog {...props}>Words.</ConfirmDialog>);

    expect(html).toMatch(/<button[^>]*border-espresso-900\/30[^>]*>Keep order</);
  });

  it("tells the page when to confirm and when to back out", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const tree = view({ onConfirm, onCancel });
    const buttons = findAll(tree, (element) => element.type === "button");
    const byLabel = (label: string) => buttons.find((button) => button.props.children === label) as Element;

    (byLabel("Cancel order").props.onClick as () => void)();
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).not.toHaveBeenCalled();

    (byLabel("Keep order").props.onClick as () => void)();
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("backs out when the dimmed area around it is clicked, but not when the dialog's own content is", () => {
    const onCancel = vi.fn();
    const tree = view({ onCancel });
    const dialog = findAll(tree, (element) => element.type === "dialog")[0];
    const click = dialog.props.onClick as (event: { target: unknown; currentTarget: unknown }) => void;
    const dialogItself = {};

    click({ target: dialogItself, currentTarget: dialogItself });
    expect(onCancel).toHaveBeenCalledOnce();

    click({ target: {}, currentTarget: dialogItself });
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("backs out when the browser closes it (the Escape key)", () => {
    const onCancel = vi.fn();
    const tree = view({ onCancel });
    const dialog = findAll(tree, (element) => element.type === "dialog")[0];

    (dialog.props.onClose as () => void)();

    expect(onCancel).toHaveBeenCalledOnce();
  });
});
