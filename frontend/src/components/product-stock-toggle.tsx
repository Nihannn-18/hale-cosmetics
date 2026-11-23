"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ROW_BUTTON, ROW_BUTTON_QUIET } from "@/components/admin-buttons";
import { useQuickNotice } from "@/components/quick-actions";
import { setProductStock, stockDone } from "@/lib/admin-catalogue";

// The stock switch of a product, from its row in the list (decided with the developer on 2026-11-23): v1 keeps no stock counts, only whether a
// product is in stock, so the one daily change is a button. A product that is in stock offers the quiet "Mark out of stock"; one that is out
// offers the ink "Back in stock", because that is the step that needs her. The API's patch changes only the flag it is sent.
type ViewProps = { name: string; inStock: boolean; pending: boolean; error: string | null; onToggle: () => void };

export function ProductStockToggleView({ name, inStock, pending, error, onToggle }: ViewProps) {
  const label = inStock ? "Mark out of stock" : "Back in stock";

  return (
    <span className="relative z-10 inline-flex flex-col items-end gap-1">
      <button type="button" disabled={pending} aria-busy={pending} aria-label={`${label}, ${name}`} onClick={onToggle} className={inStock ? ROW_BUTTON_QUIET : ROW_BUTTON}>
        {label}
      </button>
      {error ? (
        <span role="alert" className="max-w-[220px] text-right text-[12px] leading-4 text-clay">
          {error}
        </span>
      ) : null}
    </span>
  );
}

// Sends the change, then asks the server for the page again either way, so the row shows what the API now holds.
export function ProductStockToggle({ id, name, inStock }: { id: number; name: string; inStock: boolean }) {
  const router = useRouter();
  const show = useQuickNotice();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await setProductStock(id, !inStock);
    setPending(false);
    if (result.ok) show(stockDone(!inStock));
    else setError(result.message);
    router.refresh();
  }

  return <ProductStockToggleView name={name} inStock={inStock} pending={pending} error={error} onToggle={toggle} />;
}
