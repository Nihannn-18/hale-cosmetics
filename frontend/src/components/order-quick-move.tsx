"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ROW_BUTTON } from "@/components/admin-buttons";
import { useQuickNotice } from "@/components/quick-actions";
import { actionLabel, doneMessage, moveOrder } from "@/lib/order-actions";
import type { OrderStatus } from "@/lib/orders";

// The forward move of an order, from its row in the list (decided with the developer on 2026-11-23): the same words as the button on the order's
// own page ("Confirm order", "Mark ready", "Mark dispatched", "Mark as completed"), so an action keeps one name. Which move it is comes from the
// API (nextStatuses, the lifecycle's one place; `forwardMove` in lib/order-actions.ts picks it). Cancel is never offered here, because cancelling
// asks first and lives on the order's page.

type ViewProps = { orderNo: string; status: OrderStatus; pending: boolean; error: string | null; onMove: () => void };

// The part without hooks, so its handler can be tested. The name tells a screen reader which order, since a list has many of the same button.
export function OrderQuickMoveView({ orderNo, status, pending, error, onMove }: ViewProps) {
  return (
    <span className="relative z-10 inline-flex flex-col items-end gap-1">
      <button type="button" disabled={pending} aria-busy={pending} aria-label={`${actionLabel(status)}, ${orderNo}`} onClick={onMove} className={ROW_BUTTON}>
        {actionLabel(status)}
      </button>
      {error ? (
        <span role="alert" className="max-w-[220px] text-right text-[12px] leading-4 text-clay">
          {error}
        </span>
      ) : null}
    </span>
  );
}

// Sends the move, then asks the server for the page again either way, so the row shows what the API now says (or the sign in page if the login ended).
export function OrderQuickMove({ id, orderNo, status }: { id: number; orderNo: string; status: OrderStatus }) {
  const router = useRouter();
  const show = useQuickNotice();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function move() {
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await moveOrder(id, status);
    setPending(false);
    if (result.ok) show(doneMessage(status));
    else setError(result.message);
    router.refresh();
  }

  return <OrderQuickMoveView orderNo={orderNo} status={status} pending={pending} error={error} onMove={move} />;
}
