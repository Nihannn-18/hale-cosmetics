"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";

import { outlineButton } from "@/components/button-styles";

type ViewProps = {
  titleId: string;
  dialogRef: RefObject<HTMLDialogElement | null>;
  title: string;
  body: string;
  confirmLabel: string;
  keepLabel: string;
  // clay is how the designs draw a move that says no.
  tone: "dark" | "clay";
  // The move is on its way: both buttons wait for it.
  busy: boolean;
  // The API's warning that the time or resource is taken (rule R3), drawn as the design's clay box.
  clash: string | null;
  // Any other refusal, in the API's own words.
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  // The fields of the move.
  children: ReactNode;
};

// The designs' dialog with the fields of a move in it: a title in the display face, a few words, the fields, a quiet button to
// back out next to the one that does it. The part without hooks, so its handlers can be tested.
export function ActionDialogView({ titleId, dialogRef, title, body, confirmLabel, keepLabel, tone, busy, clash, error, onConfirm, onCancel, children }: ViewProps) {
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-busy={busy || undefined}
      onClose={onCancel}
      // The dimmed area around the dialog is the dialog element itself; its content is inside the inner div.
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
      className="m-auto w-[min(520px,calc(100%-40px))] rounded-[5px] border border-espresso-900/14 bg-ivory p-0 text-espresso-900 shadow-[0_12px_40px_rgba(42,36,32,0.14)] backdrop:bg-espresso-900/32"
    >
      <div className="px-7 py-[26px]">
        <div id={titleId} className="font-display text-[26px] font-light">
          {title}
        </div>
        <p className="mt-[10px] text-[14px] leading-[1.75] text-espresso-900/70">{body}</p>

        {clash ? (
          <div role="alert" className="mt-[18px] rounded-md border border-clay-500/45 bg-clay-500/6 px-[18px] py-4">
            <div className="text-[14px] text-clay-700">{clash}</div>
            <div className="mt-[6px] text-[13px] text-espresso-900/68">Choose another time or resource.</div>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="mt-[18px] text-[13px] text-clay-700">
            {error}
          </p>
        ) : null}

        {children ? <div className="mt-5 grid gap-[18px]">{children}</div> : null}

        <div className="mt-[26px] flex flex-wrap justify-end gap-[10px]">
          <button type="button" disabled={busy} onClick={onCancel} className={`${outlineButton} px-[18px] tracking-[0.12em]`}>
            {keepLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`inline-flex min-h-11 items-center justify-center rounded-md px-5 text-[12px] uppercase tracking-[0.12em] text-ivory transition-colors duration-(--motion-micro) ease-hale disabled:opacity-60 ${
              tone === "clay" ? "bg-clay-500 hover:bg-clay-700" : "bg-espresso-900 hover:bg-espresso-800"
            }`}
          >
            {busy ? "Saving…" : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}

// A native <dialog>, like the order dialog: the browser keeps keyboard focus inside it, closes it on Escape and makes the page
// behind it inert. React only has to open and close it, and to hear when the browser closed it.
export function ActionDialog({ open, ...rest }: { open: boolean } & Omit<ViewProps, "titleId" | "dialogRef">) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return <ActionDialogView titleId={titleId} dialogRef={dialogRef} {...rest} />;
}
