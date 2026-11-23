"use client";

import { DialogShellV2, useSaveDialog, type Shell } from "@/components/save-dialog";
import { useStockNotice } from "@/components/stock-workspace";
import { SelectField, TextField } from "@/components/ui/fields";
import { SwitchRow } from "@/components/ui/switch";
import { colomboDate } from "@/lib/booking-time";
import { materialOption, plainQuantity, UNITS, type RawMaterial, type Supplier } from "@/lib/inventory";
import {
  ADJUSTMENT_DIALOG,
  DONE,
  materialDialog,
  NOTES,
  prepareAdjustment,
  prepareMaterial,
  preparePurchase,
  prepareSupplier,
  PURCHASE_DIALOG,
  sendAdjustment,
  sendMaterial,
  sendPurchase,
  sendSupplier,
  supplierDialog,
  type AdjustmentBody,
  type AdjustmentField,
  type AdjustmentForm,
  type MaterialBody,
  type MaterialField,
  type MaterialForm,
  type Mode,
  type PurchaseBody,
  type PurchaseField,
  type PurchaseForm,
  type SupplierBody,
  type SupplierField,
  type SupplierForm,
} from "@/lib/stock-forms";

// The five dialogs of the Raw materials page (Admin-v2-Materials; the year chart is in the report panel). Each is a view (the fields and the
// dialog, without hooks, so its handlers can be tested) and a stateful dialog that sends the form. They share the board's look: the ledger icon,
// boxed fields in two columns, a grey note under them, "Leave it" beside the move.

const GRID = "grid gap-3.5 min-[420px]:grid-cols-2";
const SPAN = "min-[420px]:col-span-2";

// --- record a purchase -----------------------------------------------------------------------------------------------

type PurchaseViewProps = Shell<PurchaseForm, PurchaseField> & { materials: RawMaterial[]; suppliers: Supplier[] };

// A switched-off material cannot be bought (the API says so), so the choice is the materials in use. The material comes first and takes the row;
// the supplier (the material's usual one unless another is chosen), the date (today unless changed), the quantity and the total on the supplier's
// invoice follow.
export function PurchaseFields({ form, errors, materials, suppliers, onField }: Pick<PurchaseViewProps, "form" | "errors" | "materials" | "suppliers" | "onField">) {
  const chosen = materials.find((material) => String(material.id) === form.materialId);

  return (
    <div className={GRID}>
      <div className={SPAN}>
        <SelectField boxed label="Material" name="materialId" value={form.materialId} onChange={(event) => onField("materialId", event.target.value)} error={errors.materialId}>
          <option value="">Choose a material</option>
          {materials
            .filter((material) => material.active)
            .map((material) => (
              <option key={material.id} value={String(material.id)}>
                {materialOption(material)}
              </option>
            ))}
        </SelectField>
      </div>
      <SelectField boxed label="Supplier" name="supplierId" value={form.supplierId} onChange={(event) => onField("supplierId", event.target.value)} error={errors.supplierId}>
        <option value="">Usual supplier</option>
        {suppliers.map((supplier) => (
          <option key={supplier.id} value={String(supplier.id)}>
            {supplier.name}
          </option>
        ))}
      </SelectField>
      <TextField boxed label="Date" name="date" type="date" value={form.date} onChange={(event) => onField("date", event.target.value)} error={errors.purchaseDate} />
      <TextField
        boxed
        label="Quantity"
        name="quantity"
        inputMode="decimal"
        autoComplete="off"
        value={form.quantity}
        onChange={(event) => onField("quantity", event.target.value)}
        hint={chosen ? `In ${chosen.unit}` : undefined}
        error={errors.quantity}
      />
      <TextField
        boxed
        label="Total cost (Rs.)"
        name="totalCost"
        inputMode="decimal"
        autoComplete="off"
        value={form.totalCost}
        onChange={(event) => onField("totalCost", event.target.value)}
        hint="The total on the supplier's invoice"
        error={errors.totalCost}
      />
    </div>
  );
}

export function PurchaseDialogView(props: PurchaseViewProps) {
  return (
    <DialogShellV2 words={PURCHASE_DIALOG} icon="ledger" width={520} warn={NOTES.purchase} warnTone="grey" busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <PurchaseFields form={props.form} errors={props.errors} materials={props.materials} suppliers={props.suppliers} onField={props.onField} />
    </DialogShellV2>
  );
}

// --- adjust stock ----------------------------------------------------------------------------------------------------

type AdjustmentViewProps = Shell<AdjustmentForm, AdjustmentField> & { materials: RawMaterial[] };

// Every material can be adjusted, a switched-off one too: stock that is still on the shelf can be corrected. The board's "New count" is a
// signed change, which is what the API takes, so the old figure is kept and the history shows what changed.
export function AdjustmentFields({ form, errors, materials, onField }: Pick<AdjustmentViewProps, "form" | "errors" | "materials" | "onField">) {
  const chosen = materials.find((material) => String(material.id) === form.materialId);

  return (
    <div className={GRID}>
      <div className={SPAN}>
        <SelectField boxed label="Material" name="materialId" value={form.materialId} onChange={(event) => onField("materialId", event.target.value)} error={errors.materialId}>
          <option value="">Choose a material</option>
          {materials.map((material) => (
            <option key={material.id} value={String(material.id)}>
              {materialOption(material)}
            </option>
          ))}
        </SelectField>
      </div>
      <TextField
        boxed
        label="Change"
        name="change"
        autoComplete="off"
        value={form.change}
        onChange={(event) => onField("change", event.target.value)}
        hint={`${chosen ? `In ${chosen.unit}. ` : ""}Use a minus sign to take stock away, for example − 50.`}
        error={errors.quantityChange}
      />
      <TextField
        boxed
        label="Reason"
        name="reason"
        autoComplete="off"
        placeholder="Counted and corrected"
        value={form.reason}
        onChange={(event) => onField("reason", event.target.value)}
        hint="Required"
        error={errors.reason}
      />
    </div>
  );
}

export function AdjustmentDialogView(props: AdjustmentViewProps) {
  return (
    <DialogShellV2 words={ADJUSTMENT_DIALOG} icon="ledger" width={480} warn={NOTES.adjustment} warnTone="grey" busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <AdjustmentFields form={props.form} errors={props.errors} materials={props.materials} onField={props.onField} />
    </DialogShellV2>
  );
}

// --- add or edit a material ------------------------------------------------------------------------------------------

type MaterialViewProps = Shell<MaterialForm, MaterialField> & { mode: Mode; suppliers: Supplier[] };

// A new material may be given what is in hand now (the first adjustment). An existing one is switched off here, never deleted, so its history
// stays; and its unit is fixed once any stock has been recorded (the API says so if it is changed). The board has no supplier field, but a
// material's usual supplier is what a purchase starts from, so it stays.
export function MaterialFields({ mode, form, errors, suppliers, onField }: Pick<MaterialViewProps, "mode" | "form" | "errors" | "suppliers" | "onField">) {
  const unit = (UNITS as readonly string[]).includes(form.unit) ? form.unit : null;

  return (
    <div className={GRID}>
      <TextField boxed label="Name" name="name" autoComplete="off" placeholder="Kojic acid powder" value={form.name} onChange={(event) => onField("name", event.target.value)} error={errors.name} />
      <SelectField
        boxed
        label="Unit"
        name="unit"
        value={form.unit}
        onChange={(event) => onField("unit", event.target.value)}
        hint={mode === "edit" ? "The unit cannot change once stock has been recorded." : undefined}
        error={errors.unit}
      >
        <option value="">Choose a unit</option>
        {UNITS.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </SelectField>
      <div className={SPAN}>
        <SelectField boxed label="Supplier" name="supplierId" value={form.supplierId} onChange={(event) => onField("supplierId", event.target.value)} error={errors.supplierId}>
          <option value="">No supplier</option>
          {suppliers.map((supplier) => (
            <option key={supplier.id} value={String(supplier.id)}>
              {supplier.name}
            </option>
          ))}
        </SelectField>
      </div>
      {mode === "new" ? (
        <TextField
          boxed
          label="In stock now"
          name="openingStock"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={form.openingStock}
          onChange={(event) => onField("openingStock", event.target.value)}
          hint="What is in hand now. Leave it empty to start at nothing."
          error={errors.openingStock}
        />
      ) : null}
      <TextField
        boxed
        label="Tell me when it falls to"
        name="lowStockThreshold"
        inputMode="decimal"
        autoComplete="off"
        placeholder="5"
        value={form.lowStockThreshold}
        onChange={(event) => onField("lowStockThreshold", event.target.value)}
        hint={unit ? `In ${unit}` : undefined}
        error={errors.lowStockThreshold}
      />
      {mode === "edit" ? (
        <div className={SPAN}>
          <SwitchRow label="In use" hint="A material that is switched off keeps its history but cannot be bought." checked={form.active} onChange={(checked) => onField("active", checked)} />
        </div>
      ) : null}
    </div>
  );
}

export function MaterialDialogView(props: MaterialViewProps) {
  return (
    <DialogShellV2 words={materialDialog(props.mode)} icon="ledger" width={520} warn={NOTES.material} warnTone="grey" busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <MaterialFields mode={props.mode} form={props.form} errors={props.errors} suppliers={props.suppliers} onField={props.onField} />
    </DialogShellV2>
  );
}

// --- add or edit a supplier ------------------------------------------------------------------------------------------

type SupplierViewProps = Shell<SupplierForm, SupplierField> & { mode: Mode };

// The board's "What they supply" is not drawn: a supplier is a name and a phone.
export function SupplierFields({ form, errors, onField }: Pick<SupplierViewProps, "form" | "errors" | "onField">) {
  return (
    <div className={GRID}>
      <div className={SPAN}>
        <TextField boxed label="Name" name="name" autoComplete="off" value={form.name} onChange={(event) => onField("name", event.target.value)} error={errors.name} />
      </div>
      <TextField boxed label="Phone" name="phone" type="tel" autoComplete="off" placeholder="07x xxx xxxx" value={form.phone} onChange={(event) => onField("phone", event.target.value)} error={errors.phone} />
    </div>
  );
}

export function SupplierDialogView(props: SupplierViewProps) {
  return (
    <DialogShellV2 words={supplierDialog(props.mode)} icon="ledger" width={480} busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <SupplierFields form={props.form} errors={props.errors} onField={props.onField} />
    </DialogShellV2>
  );
}

const today = () => colomboDate(new Date().toISOString());

// `material` is the one chosen in advance, when the dialog is opened from a low material's row: it starts on that material and its usual supplier.
export function PurchaseDialog({ materials, suppliers, material, onClose }: { materials: RawMaterial[]; suppliers: Supplier[]; material?: RawMaterial; onClose: () => void }) {
  const notify = useStockNotice();
  const dialog = useSaveDialog<PurchaseForm, PurchaseField, PurchaseBody>({
    notify,
    start: () => ({ materialId: material ? String(material.id) : "", supplierId: material?.supplier ? String(material.supplier.id) : "", date: today(), quantity: "", totalCost: "" }),
    prepare: (form) => preparePurchase(form, today()),
    send: (body) => sendPurchase(body),
    done: DONE.purchase,
    errorKey: (field) => (field === "date" ? "purchaseDate" : field),
    onClose,
  });
  return <PurchaseDialogView {...dialog} materials={materials} suppliers={suppliers} />;
}

// `material` is the one chosen in advance, when the dialog is opened from a row of the Materials tab.
export function AdjustmentDialog({ materials, material, onClose }: { materials: RawMaterial[]; material?: RawMaterial; onClose: () => void }) {
  const notify = useStockNotice();
  const dialog = useSaveDialog<AdjustmentForm, AdjustmentField, AdjustmentBody>({
    notify,
    start: () => ({ materialId: material ? String(material.id) : "", change: "", reason: "" }),
    prepare: prepareAdjustment,
    send: (body) => sendAdjustment(body),
    done: DONE.adjustment,
    errorKey: (field) => (field === "change" ? "quantityChange" : field),
    onClose,
  });
  return <AdjustmentDialogView {...dialog} materials={materials} />;
}

// What the edit dialog starts with: the material as it is listed.
export function materialStart(material: RawMaterial | null): MaterialForm {
  return {
    name: material?.name ?? "",
    unit: material?.unit ?? "",
    supplierId: material?.supplier ? String(material.supplier.id) : "",
    lowStockThreshold: material ? plainQuantity(material.lowStockThreshold) : "",
    active: material?.active ?? true,
    openingStock: "",
  };
}

export function MaterialDialog({ mode, material, suppliers, onClose }: { mode: Mode; material: RawMaterial | null; suppliers: Supplier[]; onClose: () => void }) {
  const notify = useStockNotice();
  const dialog = useSaveDialog<MaterialForm, MaterialField, MaterialBody>({
    notify,
    start: () => materialStart(material),
    prepare: (form) => prepareMaterial(form, mode),
    send: (body) => sendMaterial(mode, material?.id ?? null, body),
    done: DONE.material[mode],
    errorKey: (field) => (field === "active" ? "name" : field),
    onClose,
  });
  return <MaterialDialogView {...dialog} mode={mode} suppliers={suppliers} />;
}

export function SupplierDialog({ mode, supplier, onClose }: { mode: Mode; supplier: Supplier | null; onClose: () => void }) {
  const notify = useStockNotice();
  const dialog = useSaveDialog<SupplierForm, SupplierField, SupplierBody>({
    notify,
    start: () => ({ name: supplier?.name ?? "", phone: supplier?.phone ?? "" }),
    prepare: prepareSupplier,
    send: (body) => sendSupplier(mode, supplier?.id ?? null, body),
    done: DONE.supplier[mode],
    errorKey: (field) => field,
    onClose,
  });
  return <SupplierDialogView {...dialog} mode={mode} />;
}
