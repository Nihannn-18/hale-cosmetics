"use client";

import { useState } from "react";

import { dashboardButton, outlineButton } from "@/components/button-styles";
import { AdjustmentDialog, MaterialDialog, PurchaseDialog, SupplierDialog } from "@/components/stock-dialogs";
import type { RawMaterial, StockTab, Supplier } from "@/lib/inventory";

export type StockDialogKind = "purchase" | "adjustment" | "material" | "supplier";

const BUTTON = "px-[18px] tracking-[0.12em]";

type ViewProps = {
  tab: StockTab;
  materials: RawMaterial[];
  suppliers: Supplier[];
  // The dialog that is open, if any.
  open: StockDialogKind | null;
  onOpen: (kind: StockDialogKind) => void;
  onClose: () => void;
};

// The buttons in the header of the page: the design's "Manual adjustment" and "Record purchase", and where something can be added,
// "New material" (on the Materials tab) or "New supplier" (on the Suppliers tab), which are not in the design. The dialog of the
// one that was pressed is drawn under them. The part without hooks, so its handlers can be tested.
export function StockButtonsView({ tab, materials, suppliers, open, onOpen, onClose }: ViewProps) {
  return (
    <div className="flex flex-wrap gap-[10px]">
      {tab === "materials" ? (
        <button type="button" onClick={() => onOpen("material")} className={`${outlineButton} ${BUTTON}`}>
          New material
        </button>
      ) : null}
      {tab === "suppliers" ? (
        <button type="button" onClick={() => onOpen("supplier")} className={`${outlineButton} ${BUTTON}`}>
          New supplier
        </button>
      ) : null}
      <button type="button" onClick={() => onOpen("adjustment")} className={`${outlineButton} ${BUTTON}`}>
        Manual adjustment
      </button>
      <button type="button" onClick={() => onOpen("purchase")} className={`${dashboardButton} px-[18px] tracking-[0.12em]`}>
        Record purchase
      </button>

      {open === "purchase" ? <PurchaseDialog materials={materials} suppliers={suppliers} onClose={onClose} /> : null}
      {open === "adjustment" ? <AdjustmentDialog materials={materials} onClose={onClose} /> : null}
      {open === "material" ? <MaterialDialog mode="new" material={null} suppliers={suppliers} onClose={onClose} /> : null}
      {open === "supplier" ? <SupplierDialog mode="new" supplier={null} onClose={onClose} /> : null}
    </div>
  );
}

export function StockButtons({ tab, materials, suppliers }: Pick<ViewProps, "tab" | "materials" | "suppliers">) {
  const [open, setOpen] = useState<StockDialogKind | null>(null);
  return <StockButtonsView tab={tab} materials={materials} suppliers={suppliers} open={open} onOpen={setOpen} onClose={() => setOpen(null)} />;
}

const NAME_BUTTON = "text-left underline-offset-4 hover:underline focus-visible:underline";

// A material's name in the table is the button that edits it (the table keeps the design's look, and nothing else in a row needs
// to be pressed). A switched-off material says so beside its name.
export function EditMaterialButton({ material, suppliers }: { material: RawMaterial; suppliers: Supplier[] }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" aria-label={`Edit ${material.name}`} onClick={() => setOpen(true)} className={NAME_BUTTON}>
        {material.name}
      </button>
      {material.active ? null : (
        <span className="ml-2 inline-block whitespace-nowrap rounded-[3px] border border-espresso-900/20 px-[7px] py-[2px] text-[10px] uppercase tracking-[0.12em] text-espresso-900/68">Switched off</span>
      )}
      {open ? <MaterialDialog mode="edit" material={material} suppliers={suppliers} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export function EditSupplierButton({ supplier }: { supplier: Supplier }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" aria-label={`Edit ${supplier.name}`} onClick={() => setOpen(true)} className={NAME_BUTTON}>
        {supplier.name}
      </button>
      {open ? <SupplierDialog mode="edit" supplier={supplier} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
