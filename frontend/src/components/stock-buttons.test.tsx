import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AddButtonView, ADD_WORDS, type AddKind } from "@/components/stock-buttons";
import { MaterialDialog, PurchaseDialog, SupplierDialog } from "@/components/stock-dialogs";
import { aMaterial, aSupplier } from "@/lib/inventory-fixtures";
import { findAll } from "@/lib/test-tree";

type Props = Parameters<typeof AddButtonView>[0];

function props(kind: AddKind, overrides: Partial<Props> = {}): Props {
  return { kind, materials: [aMaterial()], suppliers: [aSupplier()], open: false, onOpen: () => {}, onClose: () => {}, ...overrides };
}

// The button at the right of a tab's first row (Admin-v2-Materials): an ink pill 38 px high, with the dialog it opens.
describe("AddButtonView", () => {
  it("says the board's words for each tab: Add a material, Record a purchase, Add a supplier", () => {
    expect(ADD_WORDS).toEqual({ material: "Add a material", purchase: "Record a purchase", supplier: "Add a supplier" });
    for (const kind of ["material", "purchase", "supplier"] as const) {
      expect(renderToStaticMarkup(<AddButtonView {...props(kind)} />)).toMatch(new RegExp(`<button [^>]*>${ADD_WORDS[kind]}</button>`));
    }
  });

  it("draws the ink pill, 38 px high", () => {
    const html = renderToStaticMarkup(<AddButtonView {...props("material")} />);

    expect(html).toContain("h-quiet");
    expect(html).toContain("bg-ink");
    expect(html).toContain("rounded-pill");
    expect(html).toContain("text-paper");
  });

  it("opens its dialog when it is pressed", () => {
    const onOpen = vi.fn();
    const tree = AddButtonView(props("purchase", { onOpen }));
    const button = findAll(tree, (element) => element.type === "button")[0];

    (button.props.onClick as () => void)();
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("draws no dialog while it is not open", () => {
    for (const kind of ["material", "purchase", "supplier"] as const) {
      expect(renderToStaticMarkup(<AddButtonView {...props(kind)} />), kind).not.toContain("<dialog");
    }
  });

  it("draws the dialog of its own kind, and only that one, once it is open", () => {
    const dialogs = (kind: AddKind) => {
      const tree = AddButtonView(props(kind, { open: true }));
      return {
        purchase: findAll(tree, (element) => element.type === PurchaseDialog).length,
        material: findAll(tree, (element) => element.type === MaterialDialog).length,
        supplier: findAll(tree, (element) => element.type === SupplierDialog).length,
      };
    };

    expect(dialogs("purchase")).toEqual({ purchase: 1, material: 0, supplier: 0 });
    expect(dialogs("material")).toEqual({ purchase: 0, material: 1, supplier: 0 });
    expect(dialogs("supplier")).toEqual({ purchase: 0, material: 0, supplier: 1 });
  });

  it("gives the purchase dialog the materials and suppliers to choose from, and a new material and supplier none of their own", () => {
    const material = aMaterial();
    const supplier = aSupplier();
    const purchase = findAll(AddButtonView(props("purchase", { open: true })), (element) => element.type === PurchaseDialog)[0];
    const newMaterial = findAll(AddButtonView(props("material", { open: true })), (element) => element.type === MaterialDialog)[0];
    const newSupplier = findAll(AddButtonView(props("supplier", { open: true })), (element) => element.type === SupplierDialog)[0];

    expect(purchase.props).toMatchObject({ materials: [material], suppliers: [supplier] });
    expect(newMaterial.props).toMatchObject({ mode: "new", material: null, suppliers: [supplier] });
    expect(newSupplier.props).toMatchObject({ mode: "new", supplier: null });
  });

  it("closes through the handler it is given", () => {
    const onClose = vi.fn();
    const dialog = findAll(AddButtonView(props("purchase", { open: true, onClose })), (element) => element.type === PurchaseDialog)[0];

    (dialog.props.onClose as () => void)();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
