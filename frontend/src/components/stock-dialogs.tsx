"use client";

import { SelectField, TextAreaField, Toggle } from "@/components/form-controls";
import { DialogShell, useSaveDialog, type Shell } from "@/components/save-dialog";
import { useStockNotice } from "@/components/stock-workspace";
import { TextField } from "@/components/text-field";
import { colomboDate } from "@/lib/booking-time";
import { materialOption, plainQuantity, UNITS, type RawMaterial, type Supplier } from "@/lib/inventory";
import {
  ADJUSTMENT_DIALOG,
  DONE,
  materialDialog,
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

// --- record a purchase -----------------------------------------------------------------------------------------------

type PurchaseViewProps = Shell<PurchaseForm, PurchaseField> & { materials: RawMaterial[]; suppliers: Supplier[] };

// A switched-off material cannot be bought (the API says so), so the choice is the materials in use. The design's three fields
// come first; the date (today unless changed) and the supplier (the material's usual one unless another is chosen) follow.
export function PurchaseFields({ form, errors, materials, suppliers, onField }: Pick<PurchaseViewProps, "form" | "errors" | "materials" | "suppliers" | "onField">) {
  const chosen = materials.find((material) => String(material.id) === form.materialId);

  return (
    <>
      <SelectField label="Material" name="materialId" value={form.materialId} onChange={(event) => onField("materialId", event.target.value)} error={errors.materialId}>
        <option value="">Choose a material</option>
        {materials.filter((material) => material.active).map((material) => (
          <option key={material.id} value={String(material.id)}>
            {materialOption(material)}
          </option>
        ))}
      </SelectField>
      <TextField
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
        label="Total cost (Rs.)"
        name="totalCost"
        inputMode="decimal"
        autoComplete="off"
        value={form.totalCost}
        onChange={(event) => onField("totalCost", event.target.value)}
        hint="The total on the supplier's invoice"
        error={errors.totalCost}
      />
      <TextField label="Date" name="date" type="date" value={form.date} onChange={(event) => onField("date", event.target.value)} error={errors.purchaseDate} />
      <SelectField label="Supplier" name="supplierId" value={form.supplierId} onChange={(event) => onField("supplierId", event.target.value)} error={errors.supplierId}>
        <option value="">The material&apos;s usual supplier</option>
        {suppliers.map((supplier) => (
          <option key={supplier.id} value={String(supplier.id)}>
            {supplier.name}
          </option>
        ))}
      </SelectField>
    </>
  );
}

export function PurchaseDialogView(props: PurchaseViewProps) {
  return (
    <DialogShell words={PURCHASE_DIALOG} busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <PurchaseFields form={props.form} errors={props.errors} materials={props.materials} suppliers={props.suppliers} onField={props.onField} />
    </DialogShell>
  );
}

// --- adjust stock ----------------------------------------------------------------------------------------------------

type AdjustmentViewProps = Shell<AdjustmentForm, AdjustmentField> & { materials: RawMaterial[] };

// Every material can be adjusted, a switched-off one too: stock that is still on the shelf can be corrected.
export function AdjustmentFields({ form, errors, materials, onField }: Pick<AdjustmentViewProps, "form" | "errors" | "materials" | "onField">) {
  const chosen = materials.find((material) => String(material.id) === form.materialId);

  return (
    <>
      <SelectField label="Material" name="materialId" value={form.materialId} onChange={(event) => onField("materialId", event.target.value)} error={errors.materialId}>
        <option value="">Choose a material</option>
        {materials.map((material) => (
          <option key={material.id} value={String(material.id)}>
            {materialOption(material)}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Change"
        name="change"
        autoComplete="off"
        value={form.change}
        onChange={(event) => onField("change", event.target.value)}
        hint={`${chosen ? `In ${chosen.unit}. ` : ""}Use a minus sign to take stock away, for example − 50.`}
        error={errors.quantityChange}
      />
      <TextAreaField label="Reason (required)" name="reason" rows={3} value={form.reason} onChange={(event) => onField("reason", event.target.value)} error={errors.reason} />
    </>
  );
}

export function AdjustmentDialogView(props: AdjustmentViewProps) {
  return (
    <DialogShell words={ADJUSTMENT_DIALOG} busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <AdjustmentFields form={props.form} errors={props.errors} materials={props.materials} onField={props.onField} />
    </DialogShell>
  );
}

// --- add or edit a material ------------------------------------------------------------------------------------------

type MaterialViewProps = Shell<MaterialForm, MaterialField> & { mode: Mode; suppliers: Supplier[] };

// A new material may be given what is in hand now (the first adjustment). An existing one is switched off here, never deleted,
// so its history stays; and its unit is fixed once any stock has been recorded (the API says so if it is changed).
export function MaterialFields({ mode, form, errors, suppliers, onField }: Pick<MaterialViewProps, "mode" | "form" | "errors" | "suppliers" | "onField">) {
  const unit = (UNITS as readonly string[]).includes(form.unit) ? form.unit : null;

  return (
    <>
      <TextField label="Name" name="name" autoComplete="off" value={form.name} onChange={(event) => onField("name", event.target.value)} error={errors.name} />
      <SelectField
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
      <SelectField label="Supplier" name="supplierId" value={form.supplierId} onChange={(event) => onField("supplierId", event.target.value)} error={errors.supplierId}>
        <option value="">No supplier</option>
        {suppliers.map((supplier) => (
          <option key={supplier.id} value={String(supplier.id)}>
            {supplier.name}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Minimum"
        name="lowStockThreshold"
        inputMode="decimal"
        autoComplete="off"
        value={form.lowStockThreshold}
        onChange={(event) => onField("lowStockThreshold", event.target.value)}
        hint={`${unit ? `In ${unit}. ` : ""}At or below this it appears on the Low stock tab.`}
        error={errors.lowStockThreshold}
      />
      {mode === "new" ? (
        <TextField
          label="Opening stock"
          name="openingStock"
          inputMode="decimal"
          autoComplete="off"
          value={form.openingStock}
          onChange={(event) => onField("openingStock", event.target.value)}
          hint="What is in hand now. Leave it empty to start at nothing."
          error={errors.openingStock}
        />
      ) : (
        <div>
          <Toggle label="In use" checked={form.active} onChange={(checked) => onField("active", checked)} />
          <p className="text-[12px] text-espresso-900/68">A material that is switched off keeps its history but cannot be bought.</p>
        </div>
      )}
    </>
  );
}

export function MaterialDialogView(props: MaterialViewProps) {
  return (
    <DialogShell words={materialDialog(props.mode)} busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <MaterialFields mode={props.mode} form={props.form} errors={props.errors} suppliers={props.suppliers} onField={props.onField} />
    </DialogShell>
  );
}

// --- add or edit a supplier ------------------------------------------------------------------------------------------

type SupplierViewProps = Shell<SupplierForm, SupplierField> & { mode: Mode };

export function SupplierFields({ form, errors, onField }: Pick<SupplierViewProps, "form" | "errors" | "onField">) {
  return (
    <>
      <TextField label="Name" name="name" autoComplete="off" value={form.name} onChange={(event) => onField("name", event.target.value)} error={errors.name} />
      <TextField label="Phone" name="phone" type="tel" autoComplete="off" value={form.phone} onChange={(event) => onField("phone", event.target.value)} error={errors.phone} />
    </>
  );
}

export function SupplierDialogView(props: SupplierViewProps) {
  return (
    <DialogShell words={supplierDialog(props.mode)} busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <SupplierFields form={props.form} errors={props.errors} onField={props.onField} />
    </DialogShell>
  );
}

const today = () => colomboDate(new Date().toISOString());

export function PurchaseDialog({ materials, suppliers, onClose }: { materials: RawMaterial[]; suppliers: Supplier[]; onClose: () => void }) {
  const notify = useStockNotice();
  const dialog = useSaveDialog<PurchaseForm, PurchaseField, PurchaseBody>({
    notify,
    start: () => ({ materialId: "", supplierId: "", date: today(), quantity: "", totalCost: "" }),
    prepare: (form) => preparePurchase(form, today()),
    send: (body) => sendPurchase(body),
    done: DONE.purchase,
    errorKey: (field) => (field === "date" ? "purchaseDate" : field),
    onClose,
  });
  return <PurchaseDialogView {...dialog} materials={materials} suppliers={suppliers} />;
}

export function AdjustmentDialog({ materials, onClose }: { materials: RawMaterial[]; onClose: () => void }) {
  const notify = useStockNotice();
  const dialog = useSaveDialog<AdjustmentForm, AdjustmentField, AdjustmentBody>({
    notify,
    start: () => ({ materialId: "", change: "", reason: "" }),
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
