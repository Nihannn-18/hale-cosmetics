import { describe, expect, it, vi } from "vitest";

import type { PostResult } from "@/lib/browser-api";
import {
  ADJUSTMENT_DIALOG,
  DONE,
  materialDialog,
  NOTES,
  prepareAdjustment,
  preparePurchase,
  prepareMaterial,
  prepareSupplier,
  PURCHASE_DIALOG,
  sendAdjustment,
  sendMaterial,
  sendPurchase,
  sendSupplier,
  submitForm,
  supplierDialog,
  type AdjustmentForm,
  type MaterialForm,
  type PurchaseForm,
  type SaveResult,
  type SupplierForm,
} from "@/lib/stock-forms";

type Send = (method: "POST" | "PUT", path: string, body: unknown) => Promise<PostResult<unknown>>;

const refusal = (status: number, code: string, message: string, fieldErrors: { field: string; message: string }[] = []): PostResult<unknown> => ({
  ok: false,
  status,
  error: { code, message, fieldErrors },
});

const PURCHASE: PurchaseForm = { materialId: "3", supplierId: "", date: "2026-11-05", quantity: "500", totalCost: "32500" };
const ADJUSTMENT: AdjustmentForm = { materialId: "3", change: "-50", reason: "Spillage during filling" };
const MATERIAL: MaterialForm = { name: "Alpha arbutin powder", unit: "g", supplierId: "", lowStockThreshold: "250", active: true, openingStock: "" };
const SUPPLIER: SupplierForm = { name: "Colombo Botanicals", phone: "0112345678" };
const TODAY = "2026-11-18";

describe("the dialogs' words", () => {
  it("are the board's for the two stock dialogs (Admin-v2-Materials)", () => {
    expect(PURCHASE_DIALOG).toEqual({
      title: "Record a purchase",
      body: "This adds to stock and to the monthly expenditure report in one step.",
      confirmLabel: "Record it",
    });
    expect(ADJUSTMENT_DIALOG).toEqual({
      title: "Adjust stock",
      body: "For a recount, a spill or damaged stock. The old figure is kept; this is recorded as a change, not an overwrite.",
      confirmLabel: "Save the adjustment",
    });
  });

  it("do not say adjustments carry the owner's name, because a movement keeps no author in v1, or that a batch was used (rule R5)", () => {
    expect(ADJUSTMENT_DIALOG.body).not.toMatch(/your name/i);
    expect(ADJUSTMENT_DIALOG.body).not.toMatch(/batch/i);
    expect(NOTES.adjustment).toBe("Stock movements keeps every adjustment with its reason. Nothing in that table can be edited later.");
    expect(NOTES.adjustment).not.toMatch(/your name/i);
  });

  it("have a grey note for the purchase and the material, from the board", () => {
    expect(NOTES.purchase).toBe("It appears in Stock movements as a purchase, and in the report under the month of the date above.");
    expect(NOTES.material).toBe("The low level is what puts a material on the Overview page. Set it to the point where you would want to re-order, not to zero.");
  });

  it("word the material and supplier dialogs for adding and for editing", () => {
    expect(materialDialog("new")).toEqual({
      title: "Add a material",
      body: "A material is anything you buy to make a product. Choose the unit its stock is counted in.",
      confirmLabel: "Add it",
    });
    expect(materialDialog("edit")).toMatchObject({ title: "Edit material", confirmLabel: "Save changes" });
    expect(supplierDialog("new")).toEqual({ title: "Add a supplier", body: "Only what you need to re-order: who they are and how to reach them.", confirmLabel: "Add them" });
    expect(supplierDialog("edit")).toMatchObject({ title: "Edit supplier", confirmLabel: "Save changes" });
  });
});

describe("DONE", () => {
  it("says what was saved in the same words as the button that saved it", () => {
    expect(DONE.purchase).toBe("Purchase recorded");
    expect(DONE.adjustment).toBe("Adjustment saved");
    expect(DONE.material).toEqual({ new: "Material added", edit: "Material saved" });
    expect(DONE.supplier).toEqual({ new: "Supplier added", edit: "Supplier saved" });
  });
});

describe("preparePurchase", () => {
  it("builds what the API takes: ids as numbers, the quantity and the total as the text typed", () => {
    expect(preparePurchase(PURCHASE, TODAY)).toEqual({
      ok: true,
      body: { materialId: 3, purchaseDate: "2026-11-05", quantity: "500", totalCost: "32500" },
    });
  });

  it("sends the supplier when one is chosen and leaves it out when not (the API then uses the material's own)", () => {
    expect(preparePurchase({ ...PURCHASE, supplierId: "7" }, TODAY)).toMatchObject({ ok: true, body: { supplierId: 7 } });
    const without = preparePurchase(PURCHASE, TODAY);
    expect(without.ok && "supplierId" in without.body).toBe(false);
  });

  it("asks for the material", () => {
    expect(preparePurchase({ ...PURCHASE, materialId: "" }, TODAY)).toEqual({ ok: false, errors: { materialId: "Choose the material." } });
  });

  it("asks for a real date that is not in the future, and accepts today", () => {
    expect(preparePurchase({ ...PURCHASE, date: "" }, TODAY)).toMatchObject({ ok: false, errors: { purchaseDate: "Choose the date." } });
    expect(preparePurchase({ ...PURCHASE, date: "2026-02-30" }, TODAY)).toMatchObject({ ok: false, errors: { purchaseDate: "Choose the date." } });
    expect(preparePurchase({ ...PURCHASE, date: "2026-11-19" }, TODAY)).toMatchObject({
      ok: false,
      errors: { purchaseDate: "A purchase cannot be dated in the future." },
    });
    expect(preparePurchase({ ...PURCHASE, date: TODAY }, TODAY).ok).toBe(true);
    expect(preparePurchase({ ...PURCHASE, date: "2026-11-17" }, TODAY).ok).toBe(true);
  });

  it("wants a quantity above nothing with at most three decimals", () => {
    for (const bad of ["", "abc", "1,5", "-1", "0", "0.000", "1.2345", "1000000000"]) {
      const result = preparePurchase({ ...PURCHASE, quantity: bad }, TODAY);
      expect(result.ok, `quantity "${bad}"`).toBe(false);
      expect(!result.ok && result.errors.quantity, `quantity "${bad}"`).toBeTruthy();
    }
    expect(preparePurchase({ ...PURCHASE, quantity: "0.001" }, TODAY).ok).toBe(true);
    expect(preparePurchase({ ...PURCHASE, quantity: "999999999.999" }, TODAY).ok).toBe(true);
    expect(preparePurchase({ ...PURCHASE, quantity: " 12.5 " }, TODAY)).toMatchObject({ ok: true, body: { quantity: "12.5" } });
  });

  it("wants a total of nothing or more with at most two decimals, and a free purchase is fine", () => {
    for (const bad of ["", "abc", "-1", "1.005", "12345678901", "1,000"]) {
      const result = preparePurchase({ ...PURCHASE, totalCost: bad }, TODAY);
      expect(result.ok, `total "${bad}"`).toBe(false);
      expect(!result.ok && result.errors.totalCost, `total "${bad}"`).toBeTruthy();
    }
    expect(preparePurchase({ ...PURCHASE, totalCost: "0" }, TODAY).ok).toBe(true);
    expect(preparePurchase({ ...PURCHASE, totalCost: "9999999999.99" }, TODAY).ok).toBe(true);
  });

  it("says every problem at once", () => {
    const result = preparePurchase({ materialId: "", supplierId: "", date: "", quantity: "", totalCost: "" }, TODAY);

    expect(result.ok).toBe(false);
    expect(!result.ok && Object.keys(result.errors).sort()).toEqual(["materialId", "purchaseDate", "quantity", "totalCost"]);
  });
});

describe("prepareAdjustment", () => {
  it("sends a signed change as text with an ordinary minus, and the reason trimmed", () => {
    expect(prepareAdjustment({ ...ADJUSTMENT, reason: "  Spillage  " })).toEqual({
      ok: true,
      body: { materialId: 3, quantityChange: "-50", reason: "Spillage" },
    });
  });

  it("takes the design's minus sign and a plus sign, as they are typed or pasted", () => {
    expect(prepareAdjustment({ ...ADJUSTMENT, change: "− 50" })).toMatchObject({ ok: true, body: { quantityChange: "-50" } });
    expect(prepareAdjustment({ ...ADJUSTMENT, change: "−50" })).toMatchObject({ ok: true, body: { quantityChange: "-50" } });
    expect(prepareAdjustment({ ...ADJUSTMENT, change: "+20.5" })).toMatchObject({ ok: true, body: { quantityChange: "20.5" } });
    expect(prepareAdjustment({ ...ADJUSTMENT, change: "20" })).toMatchObject({ ok: true, body: { quantityChange: "20" } });
  });

  it("asks for the material", () => {
    expect(prepareAdjustment({ ...ADJUSTMENT, materialId: "" })).toMatchObject({ ok: false, errors: { materialId: "Choose the material." } });
  });

  it("wants a change that is not nothing, with at most three decimals", () => {
    for (const bad of ["", "abc", "0", "-0", "0.000", "+0", "1.2345", "-1.2345", "1,5", "--5", "1000000000", "-1000000000"]) {
      const result = prepareAdjustment({ ...ADJUSTMENT, change: bad });
      expect(result.ok, `change "${bad}"`).toBe(false);
      expect(!result.ok && result.errors.quantityChange, `change "${bad}"`).toBeTruthy();
    }
    expect(prepareAdjustment({ ...ADJUSTMENT, change: "-0.001" }).ok).toBe(true);
    expect(prepareAdjustment({ ...ADJUSTMENT, change: "-999999999.999" }).ok).toBe(true);
  });

  it("wants a reason of up to 300 characters", () => {
    expect(prepareAdjustment({ ...ADJUSTMENT, reason: "" })).toMatchObject({ ok: false, errors: { reason: "Say why the stock is changing." } });
    expect(prepareAdjustment({ ...ADJUSTMENT, reason: "   " })).toMatchObject({ ok: false, errors: { reason: "Say why the stock is changing." } });
    expect(prepareAdjustment({ ...ADJUSTMENT, reason: "x".repeat(300) }).ok).toBe(true);
    expect(prepareAdjustment({ ...ADJUSTMENT, reason: "x".repeat(301) })).toMatchObject({
      ok: false,
      errors: { reason: "Use 300 characters or fewer." },
    });
  });
});

describe("prepareMaterial", () => {
  it("builds a new material, with no opening stock when none is typed and no supplier as null", () => {
    expect(prepareMaterial(MATERIAL, "new")).toEqual({
      ok: true,
      body: { name: "Alpha arbutin powder", unit: "g", supplierId: null, lowStockThreshold: "250", active: true },
    });
  });

  it("sends the supplier, and the opening stock when there is some", () => {
    expect(prepareMaterial({ ...MATERIAL, supplierId: "7", openingStock: "120.5" }, "new")).toEqual({
      ok: true,
      body: { name: "Alpha arbutin powder", unit: "g", supplierId: 7, lowStockThreshold: "250", active: true, openingStock: "120.5" },
    });
  });

  it("never sends an opening stock when editing: only a purchase or an adjustment changes what is in hand", () => {
    const edited = prepareMaterial({ ...MATERIAL, openingStock: "120" }, "edit");
    expect(edited.ok && "openingStock" in edited.body).toBe(false);
  });

  it("sends switched off as false", () => {
    expect(prepareMaterial({ ...MATERIAL, active: false }, "edit")).toMatchObject({ ok: true, body: { active: false } });
  });

  it("trims the name and wants one, of up to 150 characters", () => {
    expect(prepareMaterial({ ...MATERIAL, name: "  Shea butter  " }, "new")).toMatchObject({ ok: true, body: { name: "Shea butter" } });
    expect(prepareMaterial({ ...MATERIAL, name: "   " }, "new")).toMatchObject({ ok: false, errors: { name: "Enter the material's name." } });
    expect(prepareMaterial({ ...MATERIAL, name: "x".repeat(150) }, "new").ok).toBe(true);
    expect(prepareMaterial({ ...MATERIAL, name: "x".repeat(151) }, "new")).toMatchObject({ ok: false, errors: { name: "Use 150 characters or fewer." } });
  });

  it("wants one of the five units", () => {
    expect(prepareMaterial({ ...MATERIAL, unit: "" }, "new")).toMatchObject({ ok: false, errors: { unit: "Choose the unit." } });
    expect(prepareMaterial({ ...MATERIAL, unit: "pcs" }, "new")).toMatchObject({ ok: false, errors: { unit: "Choose the unit." } });
    for (const unit of ["g", "kg", "ml", "l", "units"]) expect(prepareMaterial({ ...MATERIAL, unit }, "new").ok).toBe(true);
  });

  it("wants a minimum of nothing or more, and says to use 0 for none", () => {
    const missing = prepareMaterial({ ...MATERIAL, lowStockThreshold: "" }, "new");
    expect(!missing.ok && missing.errors.lowStockThreshold).toBe("Enter the minimum. Use 0 for none.");
    for (const bad of ["abc", "-1", "1.2345", "1,000", "1000000000"]) {
      const result = prepareMaterial({ ...MATERIAL, lowStockThreshold: bad }, "new");
      expect(result.ok, `minimum "${bad}"`).toBe(false);
      expect(!result.ok && result.errors.lowStockThreshold, `minimum "${bad}"`).toBeTruthy();
    }
    expect(prepareMaterial({ ...MATERIAL, lowStockThreshold: "0" }, "new").ok).toBe(true);
  });

  it("wants an opening stock, if typed, of nothing or more with at most three decimals", () => {
    for (const bad of ["abc", "-1", "1.2345", "1,000", "1000000000"]) {
      const result = prepareMaterial({ ...MATERIAL, openingStock: bad }, "new");
      expect(result.ok, `opening "${bad}"`).toBe(false);
      expect(!result.ok && result.errors.openingStock, `opening "${bad}"`).toBeTruthy();
    }
    expect(prepareMaterial({ ...MATERIAL, openingStock: "0" }, "new")).toMatchObject({ ok: true, body: { openingStock: "0" } });
  });

  it("does not check the opening stock when editing, because it is not sent", () => {
    expect(prepareMaterial({ ...MATERIAL, openingStock: "abc" }, "edit").ok).toBe(true);
  });
});

describe("prepareSupplier", () => {
  it("builds the supplier with its name and phone trimmed", () => {
    expect(prepareSupplier({ name: "  Colombo Botanicals ", phone: " 0112345678 " })).toEqual({
      ok: true,
      body: { name: "Colombo Botanicals", phone: "0112345678" },
    });
  });

  it("sends an empty phone as empty, which clears it", () => {
    expect(prepareSupplier({ name: "Colombo Botanicals", phone: "   " })).toEqual({ ok: true, body: { name: "Colombo Botanicals", phone: "" } });
  });

  it("wants a name of up to 150 characters and a phone of up to 20", () => {
    expect(prepareSupplier({ ...SUPPLIER, name: " " })).toMatchObject({ ok: false, errors: { name: "Enter the supplier's name." } });
    expect(prepareSupplier({ ...SUPPLIER, name: "x".repeat(150) }).ok).toBe(true);
    expect(prepareSupplier({ ...SUPPLIER, name: "x".repeat(151) })).toMatchObject({ ok: false, errors: { name: "Use 150 characters or fewer." } });
    expect(prepareSupplier({ ...SUPPLIER, phone: "1".repeat(20) }).ok).toBe(true);
    expect(prepareSupplier({ ...SUPPLIER, phone: "1".repeat(21) })).toMatchObject({ ok: false, errors: { phone: "Use 20 characters or fewer." } });
  });
});

describe("sendPurchase and sendAdjustment", () => {
  it("POST to the owner's endpoints with the body as built", async () => {
    const send = vi.fn<Send>().mockResolvedValue({ ok: true, status: 201, data: {} });

    expect(await sendPurchase({ materialId: 3, purchaseDate: "2026-11-05", quantity: "500", totalCost: "32500" }, send)).toEqual({ ok: true });
    expect(send).toHaveBeenLastCalledWith("POST", "/admin/purchases", { materialId: 3, purchaseDate: "2026-11-05", quantity: "500", totalCost: "32500" });
    expect(await sendAdjustment({ materialId: 3, quantityChange: "-50", reason: "Spillage" }, send)).toEqual({ ok: true });
    expect(send).toHaveBeenLastCalledWith("POST", "/admin/stock-adjustments", { materialId: 3, quantityChange: "-50", reason: "Spillage" });
  });

  it("puts the API's problem with a field next to that field", async () => {
    const send: Send = async () => refusal(400, "VALIDATION_FAILED", "Invalid", [{ field: "purchaseDate", message: "A purchase cannot be dated in the future." }]);

    const result = await sendPurchase({ materialId: 3, purchaseDate: "2026-11-30", quantity: "5", totalCost: "5" }, send);

    expect(result).toEqual({
      ok: false,
      message: "Invalid",
      sessionEnded: false,
      fieldErrors: { purchaseDate: "A purchase cannot be dated in the future." },
    });
  });

  it("blames the material for a switched-off one (the API puts it on materialId)", async () => {
    const send: Send = async () => refusal(400, "VALIDATION_FAILED", "Invalid", [{ field: "materialId", message: "That material is switched off." }]);

    const result = await sendPurchase({ materialId: 3, purchaseDate: "2026-11-05", quantity: "5", totalCost: "5" }, send);

    expect(!result.ok && result.fieldErrors).toEqual({ materialId: "That material is switched off." });
  });

  it("shows the refusal for stock that would go below nothing next to the change, in the API's words", async () => {
    const send: Send = async () => refusal(409, "INSUFFICIENT_STOCK", "Only 50.000 g is in hand.");

    const result = await sendAdjustment({ materialId: 3, quantityChange: "-80", reason: "Spillage" }, send);

    expect(result).toEqual({ ok: false, message: "Only 50.000 g is in hand.", sessionEnded: false, fieldErrors: { quantityChange: "Only 50.000 g is in hand." } });
  });

  it("says the login ended for a 401 or 403, whatever the body says", async () => {
    for (const status of [401, 403]) {
      const send: Send = async () => refusal(status, "UNAUTHENTICATED", "No session");
      const result = await sendAdjustment({ materialId: 3, quantityChange: "1", reason: "x" }, send);
      expect(result).toEqual({ ok: false, message: "Your login has ended. Sign in again.", sessionEnded: true, fieldErrors: {} });
    }
  });

  it("keeps any other refusal as a message for the dialog, and a lost connection too", async () => {
    const refused = await sendPurchase({ materialId: 3, purchaseDate: "2026-11-05", quantity: "5", totalCost: "5" }, async () => refusal(500, "UNKNOWN", "Something went wrong."));
    const lost = await sendPurchase({ materialId: 3, purchaseDate: "2026-11-05", quantity: "5", totalCost: "5" }, async () =>
      ({ ok: false, status: 0, error: { code: "NETWORK_ERROR", message: "We could not reach the server.", fieldErrors: [] } }));

    expect(refused).toEqual({ ok: false, message: "Something went wrong.", sessionEnded: false, fieldErrors: {} });
    expect(lost).toMatchObject({ ok: false, message: "We could not reach the server.", fieldErrors: {} });
  });
});

describe("sendMaterial", () => {
  const body = { name: "Alpha arbutin powder", unit: "g", supplierId: null, lowStockThreshold: "250", active: true };

  it("adds with POST and edits with PUT on the material's own address", async () => {
    const send = vi.fn<Send>().mockResolvedValue({ ok: true, status: 200, data: {} });

    await sendMaterial("new", null, body, send);
    expect(send).toHaveBeenLastCalledWith("POST", "/admin/materials", body);
    await sendMaterial("edit", 12, body, send);
    expect(send).toHaveBeenLastCalledWith("PUT", "/admin/materials/12", body);
  });

  it("puts a name that is taken next to the name, and a locked unit next to the unit", async () => {
    const taken = await sendMaterial("new", null, body, async () => refusal(409, "MATERIAL_EXISTS", "A material with that name already exists."));
    const locked = await sendMaterial("edit", 12, body, async () => refusal(409, "UNIT_LOCKED", "The unit cannot change once stock has been recorded."));

    expect(!taken.ok && taken.fieldErrors).toEqual({ name: "A material with that name already exists." });
    expect(!locked.ok && locked.fieldErrors).toEqual({ unit: "The unit cannot change once stock has been recorded." });
  });

  it("puts the API's field problems on the fields of the form, including the supplier and the opening stock", async () => {
    const send: Send = async () =>
      refusal(400, "VALIDATION_FAILED", "Invalid", [
        { field: "supplierId", message: "That supplier does not exist." },
        { field: "openingStock", message: "The opening stock cannot be negative." },
        { field: "somethingElse", message: "ignored here" },
      ]);

    const result = await sendMaterial("new", null, body, send);

    expect(!result.ok && result.fieldErrors).toEqual({
      supplierId: "That supplier does not exist.",
      openingStock: "The opening stock cannot be negative.",
    });
  });
});

describe("sendSupplier", () => {
  const body = { name: "Colombo Botanicals", phone: "0112345678" };

  it("adds with POST and edits with PUT on the supplier's own address", async () => {
    const send = vi.fn<Send>().mockResolvedValue({ ok: true, status: 200, data: {} });

    await sendSupplier("new", null, body, send);
    expect(send).toHaveBeenLastCalledWith("POST", "/admin/suppliers", body);
    await sendSupplier("edit", 4, body, send);
    expect(send).toHaveBeenLastCalledWith("PUT", "/admin/suppliers/4", body);
  });

  it("puts a name that is taken next to the name", async () => {
    const result = await sendSupplier("new", null, body, async () => refusal(409, "SUPPLIER_EXISTS", "A supplier with that name already exists."));

    expect(!result.ok && result.fieldErrors).toEqual({ name: "A supplier with that name already exists." });
  });
});

// What happens when the owner presses the dialog's button: what was typed is checked, then sent, and the dialog is told what came
// of it. The part of the dialogs that has no screen, so it can be tested.
describe("submitForm", () => {
  type Field = "name" | "phone";
  const body = { name: "Colombo Botanicals", phone: "" };

  it("sends nothing when the form is not right, and hands back what is wrong", async () => {
    const send = vi.fn<(sent: typeof body) => Promise<SaveResult<Field>>>();

    const outcome = await submitForm<Field, typeof body>({ ok: false, errors: { name: "Enter the supplier's name." } }, send);

    expect(outcome).toEqual({ kind: "invalid", errors: { name: "Enter the supplier's name." } });
    expect(send).not.toHaveBeenCalled();
  });

  it("sends what was prepared and says it was saved", async () => {
    const send = vi.fn(async (): Promise<SaveResult<Field>> => ({ ok: true }));

    const outcome = await submitForm<Field, typeof body>({ ok: true, body }, send);

    expect(outcome).toEqual({ kind: "saved" });
    expect(send).toHaveBeenCalledWith(body);
  });

  it("says the login ended, so the page can send the owner to sign in", async () => {
    const outcome = await submitForm<Field, typeof body>({ ok: true, body }, async () => ({ ok: false, message: "Your login has ended. Sign in again.", sessionEnded: true, fieldErrors: {} }));

    expect(outcome).toEqual({ kind: "sessionEnded" });
  });

  it("hands back the problems with fields, and no message for the whole form when there are some", async () => {
    const outcome = await submitForm<Field, typeof body>({ ok: true, body }, async () => ({ ok: false, message: "Invalid", sessionEnded: false, fieldErrors: { name: "Taken." } }));

    expect(outcome).toEqual({ kind: "refused", fieldErrors: { name: "Taken." }, message: null });
  });

  it("hands back the API's words for the whole form when no field is to blame", async () => {
    const outcome = await submitForm<Field, typeof body>({ ok: true, body }, async () => ({ ok: false, message: "Something went wrong.", sessionEnded: false, fieldErrors: {} }));

    expect(outcome).toEqual({ kind: "refused", fieldErrors: {}, message: "Something went wrong." });
  });
});
