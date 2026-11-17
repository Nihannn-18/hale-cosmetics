"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";

import { outlineButton } from "@/components/button-styles";

type ViewProps = {
  titleId: string;
  dialogRef: RefObject<HTMLDialogElement | null>;
  title: string;
  confirmLabel: string;
  keepLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  children: ReactNode;
};

// The designs' confirmation dialog: a title, a few words, and a quiet button to back out next to the clay one that does it
// (clay is how the designs draw a move that cannot be undone). The part without hooks, so its handlers can be tested.
export function ConfirmDialogView({ titleId, dialogRef, title, confirmLabel, keepLabel, onConfirm, onCancel, children }: ViewProps) {
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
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
        <div className="mt-[10px] text-[14px] leading-[1.75] text-espresso-900/70">{children}</div>
        <div className="mt-[26px] flex flex-wrap justify-end gap-[10px]">
          <button type="button" onClick={onCancel} className={`${outlineButton} px-[18px] tracking-[0.12em]`}>
            {keepLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-clay-500 px-5 text-[12px] uppercase tracking-[0.12em] text-ivory transition-colors duration-(--motion-micro) ease-hale hover:bg-clay-700"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}

// A native <dialog>, like the phone menu: the browser keeps keyboard focus inside it, closes it on Escape and makes the
// page behind it inert. React only has to open and close it, and to hear when the browser closed it.
export function ConfirmDialog({
  open,
  ...rest
}: { open: boolean } & Omit<ViewProps, "titleId" | "dialogRef">) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return <ConfirmDialogView titleId={titleId} dialogRef={dialogRef} {...rest} />;
}
