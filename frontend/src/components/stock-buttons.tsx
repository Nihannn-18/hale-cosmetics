"use client";

import { useState } from "react";

import { ADD_BUTTON, ROW_BUTTON } from "@/components/admin-buttons";
import { AdjustmentDialog, MaterialDialog, PurchaseDialog, SupplierDialog } from "@/components/stock-dialogs";
import type { RawMaterial, Supplier } from "@/lib/inventory";

// The buttons of the Raw materials page that open a dialog. Each keeps its own open state, so a button in a row and a button above a table do
// not need to know about each other; what they did is said by the page's notice (the workspace).
export type AddKind = "material" | "purchase" | "supplier";

// The words of the ink pill at the right of a tab's first row (Admin-v2-Materials).
export const ADD_WORDS: Record<AddKind, string> = {
  material: "Add a material",
  purchase: "Record a purchase",
  supplier: "Add a supplier",
};

type AddViewProps = {
  kind: AddKind;
  materials: RawMaterial[];
  suppliers: Supplier[];
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
};

// The button and, once pressed, its dialog. The part without hooks, so its handlers can be tested.
export function AddButtonView({ kind, materials, suppliers, open, onOpen, onClose }: AddViewProps) {
  return (
    <>
      <button type="button" onClick={onOpen} className={ADD_BUTTON}>
        {ADD_WORDS[kind]}
      </button>
      {open && kind === "purchase" ? <PurchaseDialog materials={materials} suppliers={suppliers} onClose={onClose} /> : null}
      {open && kind === "material" ? <MaterialDialog mode="new" material={null} suppliers={suppliers} onClose={onClose} /> : null}
      {open && kind === "supplier" ? <SupplierDialog mode="new" supplier={null} onClose={onClose} /> : null}
    </>
  );
}

export function AddButton(props: Pick<AddViewProps, "kind" | "materials" | "suppliers">) {
  const [open, setOpen] = useState(false);
  return <AddButtonView {...props} open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)} />;
}

// A material's name in the table is the button that opens Adjust stock for it, and it is stretched over the whole row (the board's rows open
// the adjustment). A switched-off material says so in its chip.
export function AdjustMaterialButton({ material, materials }: { material: RawMaterial; materials: RawMaterial[] }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={`Adjust stock for ${material.name}`}
        onClick={() => setOpen(true)}
        className="text-left font-medium focus-visible:focus-ring after:absolute after:inset-0 after:content-[''] pointer-coarse:min-h-11"
      >
        {material.name}
      </button>
      {open ? <AdjustmentDialog materials={materials} material={material} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

// "Record a purchase" from the row of a material that is running low (decided with the developer on 2026-11-23): the purchase dialog, starting on that
// material and its usual supplier, so the owner only enters the quantity and the cost. A purchase is still recorded by her (R5: it adds stock and is
// the report's figure; nothing here is use). It sits above the row's stretched button.
export function BuyMaterialButton({ material, materials, suppliers }: { material: RawMaterial; materials: RawMaterial[]; suppliers: Supplier[] }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" aria-label={`Record a purchase of ${material.name}`} onClick={() => setOpen(true)} className={ROW_BUTTON}>
        Record a purchase
      </button>
      {open ? <PurchaseDialog materials={materials} suppliers={suppliers} material={material} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const TEXT_BUTTON = "relative z-10 text-[12px] text-ink-3 underline-offset-4 hover:text-ink hover:underline focus-visible:focus-ring pointer-coarse:min-h-11";

// The board has no way to change a material's name, unit, supplier, minimum or whether it is in use, and the app needs one, so each row has a
// small Edit beside its unit. It sits above the row's stretched button.
export function EditMaterialButton({ material, suppliers }: { material: RawMaterial; suppliers: Supplier[] }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" aria-label={`Edit ${material.name}`} onClick={() => setOpen(true)} className={TEXT_BUTTON}>
        Edit
      </button>
      {open ? <MaterialDialog mode="edit" material={material} suppliers={suppliers} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

// A supplier's name in the table is the button that edits it (the board's rows do nothing, and the app needs a way to change a phone).
export function EditSupplierButton({ supplier }: { supplier: Supplier }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" aria-label={`Edit ${supplier.name}`} onClick={() => setOpen(true)} className="text-left font-medium underline-offset-4 hover:underline focus-visible:focus-ring pointer-coarse:min-h-11">
        {supplier.name}
      </button>
      {open ? <SupplierDialog mode="edit" supplier={supplier} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
