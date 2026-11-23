"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { MOVE_BUTTON } from "@/components/admin-buttons";
import { ActionDialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import type { AdminOrder } from "@/lib/admin-orders";
import { actionLabel, CANCEL_DIALOG, doneMessage, moveOrder, ORDER_NOTE } from "@/lib/order-actions";
import type { OrderStatus } from "@/lib/orders";
import { useTransientNotice } from "@/lib/use-transient-notice";

type ViewProps = {
  // The moves the API allows from here. The buttons are exactly these, so the rules live in one place.
  nextStatuses: OrderStatus[];
  // The move being sent right now, if any: every button waits for it.
  pending: OrderStatus | null;
  // The notice that says a move worked.
  notice: { message: string; visible: boolean };
  error: string | null;
  cancelOpen: boolean;
  // What goes between the forward move and Cancel this order: the invoice control, which the board lists there.
  middle?: ReactNode;
  onMove: (status: OrderStatus) => void;
  onAskCancel: () => void;
  onKeep: () => void;
  onConfirmCancel: () => void;
};

// The owner's buttons on an order (the "What you can do" card of Admin-v2-Core): the forward move (dark), the invoice control, and Cancel this
// order, which asks first; the small print under them; the notice that says a move worked. The Message on WhatsApp chat is on the
// customer's card. When the order is finished there is nothing to press, and the card says so. The part without hooks, so its handlers
// can be tested.
export function OrderActionsView({ nextStatuses, pending, notice, error, cancelOpen, middle, onMove, onAskCancel, onKeep, onConfirmCancel }: ViewProps) {
  const forward = nextStatuses.filter((status) => status !== "CANCELLED");
  const canCancel = nextStatuses.includes("CANCELLED");
  const busy = pending !== null;

  return (
    <div>
      <Notice message={notice.message} visible={notice.visible} tone="app" placement="top-center" />
      <div className="flex flex-col gap-2.5">
        {/* The API allows one forward move at a time (and Cancel), so the forward move is the dark one. */}
        {forward.map((status) => (
          <button key={status} type="button" disabled={busy} onClick={() => onMove(status)} className={MOVE_BUTTON.primary}>
            {actionLabel(status)}
          </button>
        ))}
        {middle}
        {canCancel ? (
          <button type="button" disabled={busy} onClick={onAskCancel} className={MOVE_BUTTON.plain}>
            {actionLabel("CANCELLED")}
          </button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-[13px] text-clay">
          {error}
        </p>
      ) : null}
      <p className="mt-4 text-[13px] leading-5 text-ink-3">{ORDER_NOTE}</p>
      {canCancel && cancelOpen ? (
        <ActionDialog
          open
          title={CANCEL_DIALOG.title}
          body={CANCEL_DIALOG.body}
          confirmLabel={CANCEL_DIALOG.confirmLabel}
          keepLabel={CANCEL_DIALOG.keepLabel}
          tone="clay"
          icon="cross"
          warn={CANCEL_DIALOG.warn}
          busy={busy}
          clash={null}
          error={null}
          onConfirm={onConfirmCancel}
          onCancel={onKeep}
        />
      ) : null}
    </div>
  );
}

// Sends a move and then asks the server for the page again, either way: it then shows what the API now says (the new
// steps and buttons, or the sign-in page if the login ended), so what is on screen is never a guess.
export function OrderActions({ order, middle }: { order: Pick<AdminOrder, "id" | "nextStatuses">; middle?: ReactNode }) {
  const router = useRouter();
  const notice = useTransientNotice();
  const [pending, setPending] = useState<OrderStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);

  async function move(status: OrderStatus) {
    if (pending) return;
    setPending(status);
    setError(null);
    setCancelOpen(false);
    const result = await moveOrder(order.id, status);
    setPending(null);
    if (result.ok) notice.show(doneMessage(status));
    else setError(result.message);
    router.refresh();
  }

  return (
    <OrderActionsView
      nextStatuses={order.nextStatuses}
      pending={pending}
      notice={{ message: notice.message, visible: notice.visible }}
      error={error}
      cancelOpen={cancelOpen}
      middle={middle}
      onMove={move}
      onAskCancel={() => setCancelOpen(true)}
      onKeep={() => setCancelOpen(false)}
      onConfirmCancel={() => move("CANCELLED")}
    />
  );
}
