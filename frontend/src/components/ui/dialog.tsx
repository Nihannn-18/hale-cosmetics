"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";

// The dialog of the v2 design (DS-v2-Components.dc.html, "Overlays"): a glass panel, 460 px wide at the most, over a page that is dimmed
// and blurred 6 px. It scales from 0.96 and fades in over 320 ms (dialog-pop in globals.css), and closing reverses it. It is a native
// <dialog>: the browser keeps keyboard focus inside it, closes it on Escape and makes the page behind it inert, so React only has to
// open and close it and to hear when the browser closed it. Each view is the part without hooks, so its handlers can be tested.
type ViewProps = {
  titleId: string;
  dialogRef: RefObject<HTMLDialogElement | null>;
  title: string;
  onClose: () => void;
  // The move is on its way.
  busy?: boolean;
  children: ReactNode;
};

const CLOSE_ICON = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6 18 18" />
    <path d="M18 6 6 18" />
  </svg>
);

export function DialogView({ titleId, dialogRef, title, onClose, busy, children }: ViewProps) {
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-busy={busy || undefined}
      onClose={onClose}
      // The dimmed area around the panel is the dialog element itself; the panel's content is inside the inner div.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="dialog-pop glass-dialog m-auto w-[min(460px,calc(100%-48px))] rounded-glass p-0 text-ink"
    >
      <div className="p-7">
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="t-h3">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-pill text-ink focus-visible:focus-ring"
          >
            {CLOSE_ICON}
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

// The buttons at the foot of a dialog: 44 px high and fully round. A quiet one backs out; ink does it; clay is a move that says no.
const BUTTON = "press inline-flex h-action items-center justify-center rounded-pill px-[22px] text-[16px] font-medium focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-60";

export function dialogButton(tone: "quiet" | "ink" | "clay"): string {
  if (tone === "quiet") return `${BUTTON} border border-line-2 bg-transparent text-ink`;
  if (tone === "clay") return `${BUTTON} bg-clay text-paper`;
  return `${BUTTON} bg-ink text-paper hover:bg-graphite`;
}

type ActionViewProps = Omit<ViewProps, "title" | "onClose" | "busy"> & {
  title: string;
  body: string;
  confirmLabel: string;
  keepLabel: string;
  // clay is a move that says no.
  tone: "ink" | "clay";
  // The move is on its way: both buttons wait for it.
  busy: boolean;
  // The API's warning that the time or resource is taken (rule R3), drawn as a clay box.
  clash: string | null;
  // Any other refusal, in the API's own words.
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

// The dialog with the fields of a move in it: a title, a few words, the fields, a quiet button to back out next to the one that does it.
export function ActionDialogView({
  titleId,
  dialogRef,
  title,
  body,
  confirmLabel,
  keepLabel,
  tone,
  busy,
  clash,
  error,
  onConfirm,
  onCancel,
  children,
}: ActionViewProps) {
  return (
    <DialogView titleId={titleId} dialogRef={dialogRef} title={title} onClose={onCancel} busy={busy}>
      <p className="mt-2.5 t-body text-ink-2">{body}</p>

      {clash ? (
        <div role="alert" className="mt-[18px] rounded-card border border-clay bg-clay-tint px-[18px] py-4">
          <div className="t-small text-clay">{clash}</div>
          <div className="mt-1.5 t-small text-ink-2">Choose another time or resource.</div>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mt-[18px] t-small text-clay">
          {error}
        </p>
      ) : null}

      {children ? <div className="mt-5 grid gap-[18px]">{children}</div> : null}

      <div className="mt-[22px] flex flex-wrap justify-end gap-3">
        <button type="button" disabled={busy} onClick={onCancel} className={dialogButton("quiet")}>
          {keepLabel}
        </button>
        <button type="button" disabled={busy} onClick={onConfirm} className={dialogButton(tone)}>
          {busy ? "Saving…" : confirmLabel}
        </button>
      </div>
    </DialogView>
  );
}

type ConfirmViewProps = Pick<ViewProps, "titleId" | "dialogRef" | "children"> & {
  title: string;
  confirmLabel: string;
  keepLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

// The confirmation dialog: a title, a few words, and a quiet button to back out next to the clay one that does it (clay is how the
// design draws a move that cannot be undone).
export function ConfirmDialogView({ titleId, dialogRef, title, confirmLabel, keepLabel, onConfirm, onCancel, children }: ConfirmViewProps) {
  return (
    <DialogView titleId={titleId} dialogRef={dialogRef} title={title} onClose={onCancel}>
      <div className="mt-2.5 t-body text-ink-2">{children}</div>
      <div className="mt-[22px] flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onCancel} className={dialogButton("quiet")}>
          {keepLabel}
        </button>
        <button type="button" onClick={onConfirm} className={dialogButton("clay")}>
          {confirmLabel}
        </button>
      </div>
    </DialogView>
  );
}

// Opens and closes the native dialog when `open` changes.
function useDialogOpen(open: boolean) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return { dialogRef, titleId };
}

export function Dialog({ open, ...rest }: { open: boolean } & Omit<ViewProps, "titleId" | "dialogRef">) {
  const { dialogRef, titleId } = useDialogOpen(open);

  return <DialogView titleId={titleId} dialogRef={dialogRef} {...rest} />;
}

export function ActionDialog({ open, ...rest }: { open: boolean } & Omit<ActionViewProps, "titleId" | "dialogRef">) {
  const { dialogRef, titleId } = useDialogOpen(open);

  return <ActionDialogView titleId={titleId} dialogRef={dialogRef} {...rest} />;
}

export function ConfirmDialog({ open, ...rest }: { open: boolean } & Omit<ConfirmViewProps, "titleId" | "dialogRef">) {
  const { dialogRef, titleId } = useDialogOpen(open);

  return <ConfirmDialogView titleId={titleId} dialogRef={dialogRef} {...rest} />;
}
