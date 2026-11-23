import { describeFailure } from "@/lib/auth-messages";
import { sendJson, type PostResult } from "@/lib/browser-api";
import { UNITS } from "@/lib/inventory";

// The forms of the Raw materials page: record a purchase, adjust stock, add or edit a material, add or edit a supplier. Each
// has a prepare function (what can be seen from the form alone: the API checks everything again, and decides about stock, names
// and units) and a send function (the owner's endpoints in docs/02-api-design.md, section 10).

export type Dialog = { title: string; body: string; confirmLabel: string };

// The board's five dialogs (Admin-v2-Materials), in its words. Where the board says something the app does not do the words differ: "New count" is
// a signed change (the API takes the change, and keeps the old figure), "Unit cost" is the total on the supplier's invoice (the server works the
// unit cost out), a batch used is not recorded (rule R5), and nothing keeps who made an adjustment, only why.
export const PURCHASE_DIALOG: Dialog = {
  title: "Record a purchase",
  body: "This adds to stock and to the monthly expenditure report in one step.",
  confirmLabel: "Record it",
};

export const ADJUSTMENT_DIALOG: Dialog = {
  title: "Adjust stock",
  body: "For a recount, a spill or damaged stock. The old figure is kept; this is recorded as a change, not an overwrite.",
  confirmLabel: "Save the adjustment",
};

// The grey notes under the fields.
export const NOTES = {
  purchase: "It appears in Stock movements as a purchase, and in the report under the month of the date above.",
  adjustment: "Stock movements keeps every adjustment with its reason. Nothing in that table can be edited later.",
  material: "The low level is what puts a material on the Overview page. Set it to the point where you would want to re-order, not to zero.",
} as const;

export type Mode = "new" | "edit";

export function materialDialog(mode: Mode): Dialog {
  return mode === "new"
    ? {
        title: "Add a material",
        body: "A material is anything you buy to make a product. Choose the unit its stock is counted in.",
        confirmLabel: "Add it",
      }
    : {
        title: "Edit material",
        body: "Change how the material is listed. The quantity in hand changes only through purchases and adjustments.",
        confirmLabel: "Save changes",
      };
}

export function supplierDialog(mode: Mode): Dialog {
  return mode === "new"
    ? { title: "Add a supplier", body: "Only what you need to re-order: who they are and how to reach them.", confirmLabel: "Add them" }
    : { title: "Edit supplier", body: "Change the supplier's name or phone.", confirmLabel: "Save changes" };
}

// What the page says once something has been saved, in the same words as the button.
export const DONE = {
  purchase: "Purchase recorded",
  adjustment: "Adjustment saved",
  material: { new: "Material added", edit: "Material saved" },
  supplier: { new: "Supplier added", edit: "Supplier saved" },
} as const;

// --- reading what was typed ------------------------------------------------------------------------------------------

export type Rules = { signed: boolean; maxDecimals: number; maxIntegerDigits: number };
export type Parsed = { ok: true; value: string } | { ok: false; message: string };

const NUMBER_HINT = "Enter a number such as 500 or 12.5.";

// A number as the API takes it, as text: digits and one decimal point, with a sign only where one makes sense. The design writes a
// loss as "− 50" with a real minus sign, so that and a space after the sign are read too. Nothing is turned into a floating
// point number, so nothing can be rounded.
export function readNumber(text: string, rules: Rules): Parsed {
  const cleaned = text.trim().replace(/−/g, "-").replace(/^([+-])\s+/, "$1");
  const match = (rules.signed ? /^([+-]?)(\d+)(?:\.(\d+))?$/ : /^()(\d+)(?:\.(\d+))?$/).exec(cleaned);
  if (!match) return { ok: false, message: NUMBER_HINT };
  const [, sign, whole, decimals = ""] = match;
  if (decimals.length > rules.maxDecimals) {
    return { ok: false, message: `Use at most ${rules.maxDecimals} ${rules.maxDecimals === 1 ? "decimal" : "decimals"}.` };
  }
  if (whole.length > rules.maxIntegerDigits) {
    return { ok: false, message: `Use at most ${rules.maxIntegerDigits} digits before the point.` };
  }
  return { ok: true, value: `${sign === "-" ? "-" : ""}${whole}${decimals === "" ? "" : `.${decimals}`}` };
}

export const isNothing = (value: string) => /^-?0+(\.0+)?$/.test(value);

export function isRealDate(date: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return false;
  const real = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return real.getUTCFullYear() === Number(match[1]) && real.getUTCMonth() === Number(match[2]) - 1 && real.getUTCDate() === Number(match[3]);
}

// --- record a purchase -----------------------------------------------------------------------------------------------

export type PurchaseForm = { materialId: string; supplierId: string; date: string; quantity: string; totalCost: string };
export type PurchaseField = "materialId" | "supplierId" | "purchaseDate" | "quantity" | "totalCost";
export type PurchaseErrors = Partial<Record<PurchaseField, string>>;
export type PurchaseBody = { materialId: number; supplierId?: number; purchaseDate: string; quantity: string; totalCost: string };

// `today` is Colombo's date: a purchase cannot be dated after it (the API refuses it too). The total is what was typed from the
// supplier's invoice; the server works out the unit cost.
export function preparePurchase(form: PurchaseForm, today: string): { ok: true; body: PurchaseBody } | { ok: false; errors: PurchaseErrors } {
  const errors: PurchaseErrors = {};

  if (form.materialId === "") errors.materialId = "Choose the material.";
  if (!isRealDate(form.date)) errors.purchaseDate = "Choose the date.";
  else if (form.date > today) errors.purchaseDate = "A purchase cannot be dated in the future.";

  let quantity = "";
  if (form.quantity.trim() === "") errors.quantity = "Enter the quantity.";
  else {
    const read = readNumber(form.quantity, { signed: false, maxDecimals: 3, maxIntegerDigits: 9 });
    if (!read.ok) errors.quantity = read.message;
    else if (isNothing(read.value)) errors.quantity = "The quantity must be more than nothing.";
    else quantity = read.value;
  }

  let totalCost = "";
  if (form.totalCost.trim() === "") errors.totalCost = "Enter the total cost.";
  else {
    const read = readNumber(form.totalCost, { signed: false, maxDecimals: 2, maxIntegerDigits: 10 });
    if (!read.ok) errors.totalCost = read.message;
    else totalCost = read.value;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    body: {
      materialId: Number(form.materialId),
      ...(form.supplierId === "" ? {} : { supplierId: Number(form.supplierId) }),
      purchaseDate: form.date,
      quantity,
      totalCost,
    },
  };
}

// --- adjust stock ----------------------------------------------------------------------------------------------------

export type AdjustmentForm = { materialId: string; change: string; reason: string };
export type AdjustmentField = "materialId" | "quantityChange" | "reason";
export type AdjustmentErrors = Partial<Record<AdjustmentField, string>>;
export type AdjustmentBody = { materialId: number; quantityChange: string; reason: string };

const MAX_REASON = 300;

export function prepareAdjustment(form: AdjustmentForm): { ok: true; body: AdjustmentBody } | { ok: false; errors: AdjustmentErrors } {
  const errors: AdjustmentErrors = {};

  if (form.materialId === "") errors.materialId = "Choose the material.";

  let quantityChange = "";
  if (form.change.trim() === "") errors.quantityChange = "Enter the change.";
  else {
    const read = readNumber(form.change, { signed: true, maxDecimals: 3, maxIntegerDigits: 9 });
    if (!read.ok) errors.quantityChange = read.message;
    else if (isNothing(read.value)) errors.quantityChange = "Enter an amount that is not zero.";
    else quantityChange = read.value;
  }

  const reason = form.reason.trim();
  if (reason === "") errors.reason = "Say why the stock is changing.";
  else if (reason.length > MAX_REASON) errors.reason = `Use ${MAX_REASON} characters or fewer.`;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, body: { materialId: Number(form.materialId), quantityChange, reason } };
}

// --- add or edit a material ------------------------------------------------------------------------------------------

export type MaterialForm = { name: string; unit: string; supplierId: string; lowStockThreshold: string; active: boolean; openingStock: string };
export type MaterialField = "name" | "unit" | "supplierId" | "lowStockThreshold" | "openingStock";
export type MaterialErrors = Partial<Record<MaterialField, string>>;
export type MaterialBody = {
  name: string;
  unit: string;
  // null leaves it with no supplier (an edit replaces the whole material, so this also clears one).
  supplierId: number | null;
  lowStockThreshold: string;
  active: boolean;
  openingStock?: string;
};

const MAX_NAME = 150;

// A new material may be given what is already in hand (the API records it as the first adjustment, "Opening stock"). An edit
// never sends it: after that, only a purchase or an adjustment changes the quantity.
export function prepareMaterial(form: MaterialForm, mode: Mode): { ok: true; body: MaterialBody } | { ok: false; errors: MaterialErrors } {
  const errors: MaterialErrors = {};

  const name = form.name.trim();
  if (name === "") errors.name = "Enter the material's name.";
  else if (name.length > MAX_NAME) errors.name = `Use ${MAX_NAME} characters or fewer.`;

  if (!(UNITS as readonly string[]).includes(form.unit)) errors.unit = "Choose the unit.";

  let lowStockThreshold = "";
  if (form.lowStockThreshold.trim() === "") errors.lowStockThreshold = "Enter the minimum. Use 0 for none.";
  else {
    const read = readNumber(form.lowStockThreshold, { signed: false, maxDecimals: 3, maxIntegerDigits: 9 });
    if (!read.ok) errors.lowStockThreshold = read.message;
    else lowStockThreshold = read.value;
  }

  let openingStock: string | undefined;
  if (mode === "new" && form.openingStock.trim() !== "") {
    const read = readNumber(form.openingStock, { signed: false, maxDecimals: 3, maxIntegerDigits: 9 });
    if (!read.ok) errors.openingStock = read.message;
    else openingStock = read.value;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    body: {
      name,
      unit: form.unit,
      supplierId: form.supplierId === "" ? null : Number(form.supplierId),
      lowStockThreshold,
      active: form.active,
      ...(openingStock === undefined ? {} : { openingStock }),
    },
  };
}

// --- add or edit a supplier ------------------------------------------------------------------------------------------

export type SupplierForm = { name: string; phone: string };
export type SupplierField = "name" | "phone";
export type SupplierErrors = Partial<Record<SupplierField, string>>;
export type SupplierBody = { name: string; phone: string };

const MAX_PHONE = 20;

export function prepareSupplier(form: SupplierForm): { ok: true; body: SupplierBody } | { ok: false; errors: SupplierErrors } {
  const errors: SupplierErrors = {};
  const name = form.name.trim();
  const phone = form.phone.trim();

  if (name === "") errors.name = "Enter the supplier's name.";
  else if (name.length > MAX_NAME) errors.name = `Use ${MAX_NAME} characters or fewer.`;
  if (phone.length > MAX_PHONE) errors.phone = `Use ${MAX_PHONE} characters or fewer.`;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, body: { name, phone } };
}

// --- sending ---------------------------------------------------------------------------------------------------------

export type SaveResult<Field extends string> =
  | { ok: true }
  | {
      ok: false;
      // The API's own words, shown as they are.
      message: string;
      // The login ran out (or is not the owner's), so the page should ask the server again, which sends them to sign in.
      sessionEnded: boolean;
      fieldErrors: Partial<Record<Field, string>>;
    };

type Send = (method: "POST" | "PUT", path: string, body: unknown) => Promise<PostResult<unknown>>;

// A failure as the dialog shows it. Some refusals are a state of the data (409) and not a bad field, but they belong next to the
// field they are about: a name that is taken, a unit that is locked, a change that would take stock below nothing.
export function failed<Field extends string>(result: Extract<PostResult<unknown>, { ok: false }>, fields: readonly Field[], codeFields: Record<string, Field>): SaveResult<Field> {
  if (result.status === 401 || result.status === 403) {
    return { ok: false, message: "Your login has ended. Sign in again.", sessionEnded: true, fieldErrors: {} };
  }
  const aboutAField = codeFields[result.error.code];
  if (aboutAField !== undefined) {
    return { ok: false, message: result.error.message, sessionEnded: false, fieldErrors: { [aboutAField]: result.error.message } as Partial<Record<Field, string>> };
  }
  const text = describeFailure(result, [...fields]);
  return { ok: false, message: text.formError ?? result.error.message, sessionEnded: false, fieldErrors: text.fieldErrors as Partial<Record<Field, string>> };
}

const PURCHASE_FIELDS = ["materialId", "supplierId", "purchaseDate", "quantity", "totalCost"] as const;
const ADJUSTMENT_FIELDS = ["materialId", "quantityChange", "reason"] as const;
const MATERIAL_FIELDS = ["name", "unit", "supplierId", "lowStockThreshold", "openingStock"] as const;
const SUPPLIER_FIELDS = ["name", "phone"] as const;

// POST /admin/purchases. The server locks the material, writes the purchase and its stock movement and raises the quantity in
// one transaction, so a purchase is all there or not there at all. The request is a parameter so a test can hand in its own.
export async function sendPurchase(body: PurchaseBody, send: Send = sendJson): Promise<SaveResult<PurchaseField>> {
  const result = await send("POST", "/admin/purchases", body);
  return result.ok ? { ok: true } : failed(result, PURCHASE_FIELDS, {});
}

// POST /admin/stock-adjustments. A change that would take the stock below nothing is a 409 INSUFFICIENT_STOCK that says how much
// is in hand.
export async function sendAdjustment(body: AdjustmentBody, send: Send = sendJson): Promise<SaveResult<AdjustmentField>> {
  const result = await send("POST", "/admin/stock-adjustments", body);
  return result.ok ? { ok: true } : failed(result, ADJUSTMENT_FIELDS, { INSUFFICIENT_STOCK: "quantityChange" });
}

// POST /admin/materials to add, PUT /admin/materials/{id} to edit. A name already taken (any case) is 409 MATERIAL_EXISTS; a unit
// cannot change once any stock was recorded (409 UNIT_LOCKED).
export async function sendMaterial(mode: Mode, id: number | null, body: MaterialBody, send: Send = sendJson): Promise<SaveResult<MaterialField>> {
  const result = mode === "new" || id === null ? await send("POST", "/admin/materials", body) : await send("PUT", `/admin/materials/${id}`, body);
  return result.ok ? { ok: true } : failed(result, MATERIAL_FIELDS, { MATERIAL_EXISTS: "name", UNIT_LOCKED: "unit" });
}

export async function sendSupplier(mode: Mode, id: number | null, body: SupplierBody, send: Send = sendJson): Promise<SaveResult<SupplierField>> {
  const result = mode === "new" || id === null ? await send("POST", "/admin/suppliers", body) : await send("PUT", `/admin/suppliers/${id}`, body);
  return result.ok ? { ok: true } : failed(result, SUPPLIER_FIELDS, { SUPPLIER_EXISTS: "name" });
}

// What came of pressing the dialog's button.
export type Outcome<Field extends string> =
  | { kind: "invalid"; errors: Partial<Record<Field, string>> }
  | { kind: "saved" }
  | { kind: "sessionEnded" }
  // `message` is the API's word for the whole form, and only when no field is to blame (otherwise the words sit by the fields).
  | { kind: "refused"; fieldErrors: Partial<Record<Field, string>>; message: string | null };

// Checks, sends and sums up: the same steps for all four dialogs. A form that is not right is not sent. The request is a
// parameter so a test can hand in its own.
export async function submitForm<Field extends string, Body>(
  prepared: { ok: true; body: Body } | { ok: false; errors: Partial<Record<Field, string>> },
  send: (body: Body) => Promise<SaveResult<Field>>,
): Promise<Outcome<Field>> {
  if (!prepared.ok) return { kind: "invalid", errors: prepared.errors };
  const result = await send(prepared.body);
  if (result.ok) return { kind: "saved" };
  if (result.sessionEnded) return { kind: "sessionEnded" };
  const blamed = Object.keys(result.fieldErrors).length > 0;
  return { kind: "refused", fieldErrors: result.fieldErrors, message: blamed ? null : result.message };
}
