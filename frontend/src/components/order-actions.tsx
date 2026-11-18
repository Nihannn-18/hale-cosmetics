"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { dashboardButton, outlineButton, textLink } from "@/components/button-styles";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SavedNotice } from "@/components/form-controls";
import type { AdminOrder } from "@/lib/admin-orders";
import { actionLabel, doneMessage, moveOrder, whatsAppLink } from "@/lib/order-actions";
import type { OrderStatus } from "@/lib/orders";

type ViewProps = {
  // The moves the API allows from here. The buttons are exactly these, so the rules live in one place.
  nextStatuses: OrderStatus[];
  // The move being sent right now, if any: every button waits for it.
  pending: OrderStatus | null;
  message: string | null;
  error: string | null;
  whatsAppHref: string | null;
  cancelOpen: boolean;
  onMove: (status: OrderStatus) => void;
  onAskCancel: () => void;
  onKeep: () => void;
  onConfirmCancel: () => void;
};

// The owner's buttons on an order: the forward move (dark), Cancel order (a quiet outline that asks first), and the
// pre-filled WhatsApp chat. The designs have none of these, so they use the designs' own buttons and dialog.
export function OrderActionsView({
  nextStatuses,
  pending,
  message,
  error,
  whatsAppHref,
  cancelOpen,
  onMove,
  onAskCancel,
  onKeep,
  onConfirmCancel,
}: ViewProps) {
  const forward = nextStatuses.filter((status) => status !== "CANCELLED");
  const canCancel = nextStatuses.includes("CANCELLED");
  const busy = pending !== null;

  return (
    <div>
      {message ? <SavedNotice>{message}</SavedNotice> : null}
      <div className="flex flex-wrap items-center gap-[10px]">
        {forward.map((status) => (
          <button key={status} type="button" disabled={busy} onClick={() => onMove(status)} className={dashboardButton}>
            {actionLabel(status)}
          </button>
        ))}
        {canCancel ? (
          <button type="button" disabled={busy} onClick={onAskCancel} className={`${outlineButton} min-h-11 tracking-[0.14em]`}>
            {actionLabel("CANCELLED")}
          </button>
        ) : null}
        {whatsAppHref ? (
          <a href={whatsAppHref} target="_blank" rel="noopener noreferrer" className={textLink}>
            Message on WhatsApp
          </a>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-[13px] text-clay-700">
          {error}
        </p>
      ) : null}
      {canCancel ? (
        <ConfirmDialog
          open={cancelOpen}
          title="Cancel this order"
          confirmLabel={actionLabel("CANCELLED")}
          keepLabel="Keep order"
          onConfirm={onConfirmCancel}
          onCancel={onKeep}
        >
          The order stays in the list, marked Cancelled. This cannot be undone.
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

// Sends a move and then asks the server for the page again, either way: it then shows what the API now says (the new
// steps and buttons, or the sign-in page if the login ended), so what is on screen is never a guess.
export function OrderActions({ order }: { order: Pick<AdminOrder, "id" | "orderNo" | "nextStatuses" | "customer"> }) {
  const router = useRouter();
  const [pending, setPending] = useState<OrderStatus | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);

  async function move(status: OrderStatus) {
    if (pending) return;
    setPending(status);
    setMessage(null);
    setError(null);
    setCancelOpen(false);
    const result = await moveOrder(order.id, status);
    setPending(null);
    if (result.ok) setMessage(doneMessage(status));
    else setError(result.message);
    router.refresh();
  }

  return (
    <OrderActionsView
      nextStatuses={order.nextStatuses}
      pending={pending}
      message={message}
      error={error}
      whatsAppHref={whatsAppLink(order.customer.phone, order.customer.fullName, order.orderNo)}
      cancelOpen={cancelOpen}
      onMove={move}
      onAskCancel={() => setCancelOpen(true)}
      onKeep={() => setCancelOpen(false)}
      onConfirmCancel={() => move("CANCELLED")}
    />
  );
}
