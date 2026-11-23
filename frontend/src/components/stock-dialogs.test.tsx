import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  AdjustmentDialogView,
  AdjustmentFields,
  MaterialDialogView,
  MaterialFields,
  materialStart,
  PurchaseDialogView,
  PurchaseFields,
  SupplierDialogView,
  SupplierFields,
} from "@/components/stock-dialogs";
import { aMaterial, aSupplier } from "@/lib/inventory-fixtures";
import type { AdjustmentForm, MaterialForm, PurchaseForm, SupplierForm } from "@/lib/stock-forms";
import { findAll } from "@/lib/test-tree";

const MATERIALS = [
  aMaterial({ id: 1, name: "Alpha arbutin powder", unit: "g" }),
  aMaterial({ id: 2, name: "Amber dropper bottles", unit: "units" }),
  aMaterial({ id: 3, name: "Retired jars", unit: "units", active: false }),
];
const SUPPLIERS = [aSupplier({ id: 4, name: "Colombo Botanicals" }), aSupplier({ id: 5, name: "Kandy Glass" })];

const noop = () => {};
const shell = { error: null, busy: false, onField: noop, onConfirm: noop, onClose: noop };

const PURCHASE: PurchaseForm = { materialId: "", supplierId: "", date: "2026-11-18", quantity: "", totalCost: "" };
const ADJUSTMENT: AdjustmentForm = { materialId: "", change: "", reason: "" };
const MATERIAL: MaterialForm = { name: "", unit: "", supplierId: "", lowStockThreshold: "", active: true, openingStock: "" };
const SUPPLIER: SupplierForm = { name: "", phone: "" };

// The element that holds a field, found by its name, so a test can type into it the way a browser would.
function field(tree: ReturnType<typeof PurchaseFields>, name: string) {
  const found = findAll(tree, (element) => element.props.name === name);
  expect(found, `a field named ${name}`).toHaveLength(1);
  return found[0].props as { onChange: (event: { target: { value: string } }) => void };
}

// The number of labelled fields in some markup: each input, select and textarea.
const controls = (html: string) => (html.match(/<(input|select|textarea)\b/g) ?? []).length;

describe("PurchaseDialogView", () => {
  const view = (overrides: Partial<Parameters<typeof PurchaseDialogView>[0]> = {}) =>
    renderToStaticMarkup(<PurchaseDialogView form={PURCHASE} errors={{}} materials={MATERIALS} suppliers={SUPPLIERS} {...shell} {...overrides} />);

  it("has the board's title, words, ledger icon and buttons: 'Record it' and 'Leave it'", () => {
    const html = view();

    expect(html).toContain("Record a purchase");
    expect(html).toContain("This adds to stock and to the monthly expenditure report in one step.");
    expect(html).toContain("M7 5.5h10v13H7z");
    expect(html).toContain(">Record it<");
    expect(html).toContain(">Leave it<");
    expect(html).not.toContain(">Cancel<");
  });

  it("is 520 px wide, with a grey note under the fields about where the purchase appears", () => {
    const html = view();

    expect(html).toContain("w-[min(520px,calc(100%-48px))]");
    expect(html).toMatch(/<div class="[^"]*bg-paper-3[^"]*">It appears in Stock movements as a purchase, and in the report under the month of the date above\.<\/div>/);
  });

  it("has the board's fields in its order: the material, the supplier, the date, the quantity and the total on the invoice", () => {
    const html = view();

    const labels = ["Material", "Supplier", "Date", "Quantity", "Total cost (Rs.)"].map((label) => html.indexOf(`>${label}</label>`));
    expect(labels.every((position) => position > -1)).toBe(true);
    expect([...labels].sort((a, b) => a - b)).toEqual(labels);
    expect(controls(html)).toBe(5);
  });

  it("draws the fields as the board's boxed 42 px inputs, the material across both columns", () => {
    const html = view();

    expect(html.match(/h-\[42px\]/g)?.length).toBeGreaterThanOrEqual(5);
    expect(html).toContain("min-[420px]:col-span-2");
    expect(html).not.toContain("field-line");
  });

  it("offers the materials in use, with their units, and not a switched-off one (the API refuses it)", () => {
    const html = view();

    expect(html).toContain('<option value="" selected="">Choose a material</option>');
    expect(html).toContain('<option value="1">Alpha arbutin powder (g)</option>');
    expect(html).toContain('<option value="2">Amber dropper bottles (units)</option>');
    expect(html).not.toContain("Retired jars");
  });

  it("offers each supplier, and the material's usual one when none is chosen", () => {
    const html = view();

    expect(html).toContain('<option value="" selected="">Usual supplier</option>');
    expect(html).toContain(">Colombo Botanicals<");
    expect(html).toContain(">Kandy Glass<");
  });

  it("shows the date it was given, as a date input", () => {
    expect(view()).toMatch(/type="date"[^>]*value="2026-11-18"|value="2026-11-18"[^>]*type="date"/);
  });

  it("says what unit the quantity is in once a material is chosen, and not before", () => {
    expect(view()).not.toMatch(/>In [^<]*</);
    expect(view({ form: { ...PURCHASE, materialId: "1" } })).toContain(">In g<");
    expect(view({ form: { ...PURCHASE, materialId: "2" } })).toContain("In units");
  });

  it("says the total is the invoice's", () => {
    expect(view()).toContain("The total on the supplier&#x27;s invoice");
  });

  it("puts each problem next to its field, and the date's problem is the API's purchaseDate", () => {
    const html = view({
      errors: { materialId: "Choose the material.", quantity: "Enter the quantity.", totalCost: "Enter the total cost.", purchaseDate: "Choose the date.", supplierId: "That supplier does not exist." },
    });

    for (const message of ["Choose the material.", "Enter the quantity.", "Enter the total cost.", "Choose the date.", "That supplier does not exist."]) {
      expect(html).toContain(message);
    }
    expect(html.match(/aria-invalid="true"/g)).toHaveLength(5);
  });

  it("shows no problem before there is one", () => {
    const html = view();

    expect(html).not.toContain("aria-invalid");
    expect(html).not.toContain('role="alert"');
  });

  it("shows the API's words for the whole form", () => {
    expect(view({ error: "We could not reach the server." })).toMatch(/role="alert"[^>]*>We could not reach the server\./);
  });

  it("holds both buttons while it saves", () => {
    const html = view({ busy: true });

    expect(html).toContain("Saving…");
    expect(html.match(/<button[^>]*\sdisabled=""/g)).toHaveLength(2);
  });

  it("passes what is typed on, by the name of the field", () => {
    const onField = vi.fn();
    const tree = PurchaseFields({ form: PURCHASE, errors: {}, materials: MATERIALS, suppliers: SUPPLIERS, onField });

    field(tree, "materialId").onChange({ target: { value: "2" } });
    field(tree, "quantity").onChange({ target: { value: "500" } });
    field(tree, "totalCost").onChange({ target: { value: "32500" } });
    field(tree, "date").onChange({ target: { value: "2026-11-05" } });
    field(tree, "supplierId").onChange({ target: { value: "5" } });

    expect(onField.mock.calls).toEqual([
      ["materialId", "2"],
      ["quantity", "500"],
      ["totalCost", "32500"],
      ["date", "2026-11-05"],
      ["supplierId", "5"],
    ]);
  });

  it("hands its button and its way out to the dialog", () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    const tree = PurchaseDialogView({ form: PURCHASE, errors: {}, materials: MATERIALS, suppliers: SUPPLIERS, ...shell, onConfirm, onClose });

    expect(tree.props.onConfirm).toBe(onConfirm);
    expect(tree.props.onClose).toBe(onClose);
  });
});

describe("AdjustmentDialogView", () => {
  const view = (overrides: Partial<Parameters<typeof AdjustmentDialogView>[0]> = {}) =>
    renderToStaticMarkup(<AdjustmentDialogView form={ADJUSTMENT} errors={{}} materials={MATERIALS} {...shell} {...overrides} />);

  it("has the board's title, words and buttons, 480 px wide, and no claim that it is logged against the owner's name or that a batch was used", () => {
    const html = view();

    expect(html).toContain("Adjust stock");
    expect(html).toContain("For a recount, a spill or damaged stock. The old figure is kept; this is recorded as a change, not an overwrite.");
    expect(html).toContain(">Save the adjustment<");
    expect(html).toContain(">Leave it<");
    expect(html).toContain("w-[min(480px,calc(100%-48px))]");
    expect(html).not.toMatch(/your name/i);
    expect(html).not.toMatch(/batch/i);
  });

  it("has a grey note that every adjustment is kept with its reason", () => {
    expect(view()).toMatch(/<div class="[^"]*bg-paper-3[^"]*">Stock movements keeps every adjustment with its reason\. Nothing in that table can be edited later\.<\/div>/);
  });

  it("has Material, Change and Reason, the reason being required by the API", () => {
    const html = view();

    const labels = ["Material", "Change", "Reason"].map((label) => html.indexOf(`>${label}</label>`));
    expect(labels.every((position) => position > -1)).toBe(true);
    expect([...labels].sort((a, b) => a - b)).toEqual(labels);
    expect(controls(html)).toBe(3);
    expect(html).toContain('placeholder="Counted and corrected"');
    expect(html).toContain(">Required<");
  });

  it("lists every material, a switched-off one too, because stock still on the shelf can be corrected", () => {
    const html = view();

    expect(html).toContain('<option value="" selected="">Choose a material</option>');
    expect(html).toContain('<option value="1">Alpha arbutin powder (g)</option>');
    expect(html).toContain('<option value="3">Retired jars (units), switched off</option>');
  });

  it("tells how to take stock away, and the unit once a material is chosen", () => {
    expect(view()).toContain("Use a minus sign to take stock away, for example − 50.");
    expect(view()).not.toMatch(/>In [^<]*</);
    expect(view()).not.toContain("undefined");
    expect(view({ form: { ...ADJUSTMENT, materialId: "1" } })).toContain("In g. Use a minus sign to take stock away");
  });

  it("puts each problem next to its field, the change's problem being the API's quantityChange", () => {
    const html = view({ errors: { materialId: "Choose the material.", quantityChange: "Only 50 g is in hand.", reason: "Say why the stock is changing." } });

    expect(html).toContain("Choose the material.");
    expect(html).toContain("Only 50 g is in hand.");
    expect(html).toContain("Say why the stock is changing.");
    expect(html.match(/aria-invalid="true"/g)).toHaveLength(3);
  });

  it("passes what is typed on, by the name of the field", () => {
    const onField = vi.fn();
    const tree = AdjustmentFields({ form: ADJUSTMENT, errors: {}, materials: MATERIALS, onField });

    field(tree, "materialId").onChange({ target: { value: "1" } });
    field(tree, "change").onChange({ target: { value: "− 50" } });
    field(tree, "reason").onChange({ target: { value: "Spillage" } });

    expect(onField.mock.calls).toEqual([
      ["materialId", "1"],
      ["change", "− 50"],
      ["reason", "Spillage"],
    ]);
  });

  it("holds both buttons while it saves and shows the API's words for the whole form", () => {
    const html = view({ busy: true, error: "Something went wrong." });

    expect(html.match(/<button[^>]*\sdisabled=""/g)).toHaveLength(2);
    expect(html).toMatch(/role="alert"[^>]*>Something went wrong\./);
  });
});

describe("MaterialDialogView", () => {
  const view = (overrides: Partial<Parameters<typeof MaterialDialogView>[0]> = {}) =>
    renderToStaticMarkup(<MaterialDialogView mode="new" form={MATERIAL} errors={{}} suppliers={SUPPLIERS} {...shell} {...overrides} />);

  it("words adding and editing differently, in the board's words", () => {
    expect(view()).toContain("Add a material");
    expect(view()).toContain("A material is anything you buy to make a product. Choose the unit its stock is counted in.");
    expect(view()).toContain(">Add it<");
    expect(view()).toContain(">Leave it<");
    expect(view({ mode: "edit" })).toContain("Edit material");
    expect(view({ mode: "edit" })).toContain(">Save changes<");
  });

  it("is 520 px wide, with the ledger icon and a grey note about the low level and the Overview", () => {
    const html = view();

    expect(html).toContain("w-[min(520px,calc(100%-48px))]");
    expect(html).toContain("M7 5.5h10v13H7z");
    expect(html).toMatch(/<div class="[^"]*bg-paper-3[^"]*">The low level is what puts a material on the Overview page\. Set it to the point where you would want to re-order, not to zero\.<\/div>/);
  });

  it("asks a new material for name, unit, supplier, what is in stock now and the level to be told at", () => {
    const html = view();

    const labels = ["Name", "Unit", "Supplier", "In stock now", "Tell me when it falls to"].map((label) => html.indexOf(`>${label}</label>`));
    expect(labels.every((position) => position > -1)).toBe(true);
    expect([...labels].sort((a, b) => a - b)).toEqual(labels);
    expect(html).not.toContain("In use");
    expect(html).toContain("What is in hand now. Leave it empty to start at nothing.");
  });

  it("asks an existing material for the same, with In use instead of an opening stock", () => {
    const html = view({ mode: "edit" });

    expect(html).not.toContain("Opening stock");
    expect(html).toContain("In use");
    expect(html).toMatch(/role="switch"[^>]*aria-checked="true"/);
    expect(html).toContain("A material that is switched off keeps its history but cannot be bought.");
  });

  it("shows the switch off when the material is switched off", () => {
    expect(view({ mode: "edit", form: { ...MATERIAL, active: false } })).toMatch(/role="switch"[^>]*aria-checked="false"/);
  });

  it("warns on an existing material that its unit is fixed once stock is recorded, and not on a new one", () => {
    expect(view({ mode: "edit" })).toContain("The unit cannot change once stock has been recorded.");
    expect(view()).not.toContain("The unit cannot change");
  });

  it("offers the five units and a supplier or none", () => {
    const html = view();

    expect(html).toContain('<option value="" selected="">Choose a unit</option>');
    for (const unit of ["g", "kg", "ml", "l", "units"]) expect(html).toContain(`<option value="${unit}">${unit}</option>`);
    expect(html).not.toContain(">pcs<");
    expect(html).toContain('<option value="" selected="">No supplier</option>');
    expect(html).toContain('<option value="4">Colombo Botanicals</option>');
    expect(html).toContain('<option value="5">Kandy Glass</option>');
  });

  it("says what unit the level is in once one is chosen, and not before, and no longer sends anyone to a Low stock tab", () => {
    expect(view()).not.toContain("Low stock");
    expect(view()).not.toMatch(/>In (g|kg|ml|l|units)</);
    expect(view()).not.toContain("undefined");
    expect(view({ form: { ...MATERIAL, unit: "kg" } })).toContain(">In kg<");
  });

  it("puts each problem next to its field", () => {
    const html = view({
      errors: { name: "Enter the material's name.", unit: "Choose the unit.", supplierId: "That supplier does not exist.", lowStockThreshold: "Enter the minimum. Use 0 for none.", openingStock: "Use at most 3 decimals." },
    });

    expect(html).toContain("Enter the material&#x27;s name.");
    expect(html).toContain("Choose the unit.");
    expect(html).toContain("That supplier does not exist.");
    expect(html).toContain("Enter the minimum. Use 0 for none.");
    expect(html).toContain("Use at most 3 decimals.");
    expect(html.match(/aria-invalid="true"/g)).toHaveLength(5);
  });

  it("passes what is typed, chosen and switched on, by the name of the field", () => {
    const onField = vi.fn();
    const tree = MaterialFields({ mode: "new", form: MATERIAL, errors: {}, suppliers: SUPPLIERS, onField });
    const edit = MaterialFields({ mode: "edit", form: MATERIAL, errors: {}, suppliers: SUPPLIERS, onField });

    field(tree, "name").onChange({ target: { value: "Niacinamide" } });
    field(tree, "unit").onChange({ target: { value: "g" } });
    field(tree, "supplierId").onChange({ target: { value: "4" } });
    field(tree, "lowStockThreshold").onChange({ target: { value: "400" } });
    field(tree, "openingStock").onChange({ target: { value: "640" } });
    const toggle = findAll(edit, (element) => element.props.role === undefined && element.props.label === "In use")[0];
    (toggle.props.onChange as (checked: boolean) => void)(false);

    expect(onField.mock.calls).toEqual([
      ["name", "Niacinamide"],
      ["unit", "g"],
      ["supplierId", "4"],
      ["lowStockThreshold", "400"],
      ["openingStock", "640"],
      ["active", false],
    ]);
  });
});

describe("SupplierDialogView", () => {
  const view = (overrides: Partial<Parameters<typeof SupplierDialogView>[0]> = {}) =>
    renderToStaticMarkup(<SupplierDialogView mode="new" form={SUPPLIER} errors={{}} {...shell} {...overrides} />);

  it("words adding and editing differently, in the board's words, 480 px wide", () => {
    expect(view()).toContain("Add a supplier");
    expect(view()).toContain("Only what you need to re-order: who they are and how to reach them.");
    expect(view()).toContain(">Add them<");
    expect(view()).toContain(">Leave it<");
    expect(view()).toContain("w-[min(480px,calc(100%-48px))]");
    expect(view()).toContain("M7 5.5h10v13H7z");
    expect(view({ mode: "edit" })).toContain("Edit supplier");
    expect(view({ mode: "edit" })).toContain(">Save changes<");
  });

  it("has no grey note and no What they supply: a supplier is a name and a phone", () => {
    const html = view();

    expect(html).not.toContain("bg-paper-3");
    expect(html).not.toContain("What they supply");
  });

  it("asks for a name and a phone", () => {
    const html = view();

    expect(html.indexOf(">Name<")).toBeGreaterThan(-1);
    expect(html.indexOf(">Name<")).toBeLessThan(html.indexOf(">Phone<"));
    expect(controls(html)).toBe(2);
    expect(html).toContain('type="tel"');
  });

  it("puts each problem next to its field", () => {
    const html = view({ errors: { name: "Enter the supplier's name.", phone: "Use 20 characters or fewer." } });

    expect(html).toContain("Enter the supplier&#x27;s name.");
    expect(html).toContain("Use 20 characters or fewer.");
    expect(html.match(/aria-invalid="true"/g)).toHaveLength(2);
  });

  it("passes what is typed on, by the name of the field", () => {
    const onField = vi.fn();
    const tree = SupplierFields({ form: SUPPLIER, errors: {}, onField });

    field(tree, "name").onChange({ target: { value: "Kandy Glass" } });
    field(tree, "phone").onChange({ target: { value: "0812345678" } });

    expect(onField.mock.calls).toEqual([
      ["name", "Kandy Glass"],
      ["phone", "0812345678"],
    ]);
  });
});

// What the edit dialog starts with: the material as it is listed.
describe("materialStart", () => {
  it("is empty for a new material, which is in use", () => {
    expect(materialStart(null)).toEqual({ name: "", unit: "", supplierId: "", lowStockThreshold: "", active: true, openingStock: "" });
  });

  it("is the material as listed, with the minimum as a plain number and the supplier as an id", () => {
    expect(materialStart(aMaterial({ name: "Shea butter, raw", unit: "kg", supplier: { id: 7, name: "Kandy Glass" }, lowStockThreshold: "5.000", active: false }))).toEqual({
      name: "Shea butter, raw",
      unit: "kg",
      supplierId: "7",
      lowStockThreshold: "5",
      active: false,
      openingStock: "",
    });
  });

  it("has no supplier for a material without one", () => {
    expect(materialStart(aMaterial({ supplier: undefined })).supplierId).toBe("");
  });
});
