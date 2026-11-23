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
  // A round 38 px icon before the title, and the words that sit under the title beside it (the dashboard's action dialogs,
  // Admin-v2-Core). Without an icon the title stands alone, as in the shop's dialogs.
  icon?: DialogIcon;
  lead?: ReactNode;
  // How wide the panel may be. The dashboard's two-column forms (the Raw materials dialogs) are wider than the design system's 460 px.
  width?: DialogWidth;
  children: ReactNode;
};

export type DialogIcon = "tick" | "clock" | "cross" | "doc" | "card" | "ledger";

// 460 px at the most, as the design system draws a dialog; the Raw materials board draws 480, 520 and 620. Every class is written whole,
// so Tailwind finds it.
export type DialogWidth = 460 | 480 | 520 | 620;
const WIDTH: Record<DialogWidth, string> = {
  460: "w-[min(460px,calc(100%-48px))]",
  480: "w-[min(480px,calc(100%-48px))]",
  520: "w-[min(520px,calc(100%-48px))]",
  620: "w-[min(620px,calc(100%-48px))]",
};

const ICONS: Record<DialogIcon, ReactNode> = {
  tick: (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5 10 17.5 19 7" />
    </svg>
  ),
  clock: (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4.6a7.4 7.4 0 1 1 0 14.8 7.4 7.4 0 0 1 0-14.8Z" />
      <path d="M12 8.4V12l2.6 1.8" />
    </svg>
  ),
  cross: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6 18 18" />
      <path d="M18 6 6 18" />
    </svg>
  ),
  doc: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 4.5h7l4 4v11H7z" />
      <path d="M13.5 4.5v4.5H18" />
    </svg>
  ),
  card: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.5 8h15v9h-15z" />
      <path d="M4.5 11h15" />
    </svg>
  ),
  ledger: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 5.5h10v13H7z" />
      <path d="M7 10h10" />
      <path d="M7 14.5h10" />
    </svg>
  ),
};

const CLOSE_ICON = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6 18 18" />
    <path d="M18 6 6 18" />
  </svg>
);

export function DialogView({ titleId, dialogRef, title, onClose, busy, icon, lead, width = 460, children }: ViewProps) {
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
      className={`dialog-pop glass-dialog m-auto ${WIDTH[width]} rounded-glass p-0 text-ink`}
    >
      <div className="p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-[13px]">
            {icon ? (
              <span className={`inline-flex size-[38px] flex-none items-center justify-center rounded-pill text-paper ${icon === "cross" ? "bg-clay" : "bg-ink"}`}>
                {ICONS[icon]}
              </span>
            ) : null}
            <div className="min-w-0">
              <h2 id={titleId} className="t-h3">
                {title}
              </h2>
              {lead}
            </div>
          </div>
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

type ActionViewProps = Omit<ViewProps, "title" | "onClose" | "busy" | "children"> & {
  // The fields of the move, if it has any.
  children?: ReactNode;
  title: string;
  body: string;
  confirmLabel: string;
  keepLabel: string;
  // clay is a move that says no.
  tone: "ink" | "clay";
  // The move is on its way: both buttons wait for it.
  busy: boolean;
  // The API's warning that the time or resource is taken (rule R3), drawn as a clay box that begins "That time is already taken."
  clash: string | null;
  // A warning under the fields, in a clay box, for a move that cannot be undone; or, as a "note", in a grey one (the Raw materials dialogs).
  warn?: string;
  warnTone?: "clay" | "grey";
  icon?: DialogIcon;
  // Any other refusal, in the API's own words.
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

// The dialog with the fields of a move in it: a title, a few words, the fields, a quiet button to back out next to the one that does it.
// With an icon the few words sit under the title, beside the icon, as the dashboard's dialogs draw them.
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
  warn,
  warnTone = "clay",
  icon,
  width,
  error,
  onConfirm,
  onCancel,
  children,
}: ActionViewProps) {
  const words = icon ? "mt-[7px] text-[15px] leading-[23px] text-ink-2" : "mt-2.5 t-body text-ink-2";

  return (
    <DialogView
      titleId={titleId}
      dialogRef={dialogRef}
      title={title}
      onClose={onCancel}
      busy={busy}
      icon={icon}
      width={width}
      lead={icon ? <p className={words}>{body}</p> : undefined}
    >
      {icon ? null : <p className={words}>{body}</p>}

      {children ? <div className="mt-5 grid gap-[18px]">{children}</div> : null}

      {clash ? (
        <div role="alert" className="mt-3.5 flex items-start gap-2.5 rounded-card bg-clay-tint px-[15px] py-[13px]">
          <svg className="mt-0.5 flex-none text-clay" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M12 7v6" />
            <path d="M12 16.5h.01" />
          </svg>
          <div className="text-[14px] leading-[21px] text-clay">
            <strong className="font-semibold">That time is already taken.</strong> <span className="text-ink-2">{clash} Pick another time, or another staff member or room.</span>
          </div>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mt-[18px] t-small text-clay">
          {error}
        </p>
      ) : null}
      {warn ? (
        <div className={`mt-[18px] rounded-card px-[15px] py-[13px] text-[14px] leading-[21px] ${warnTone === "grey" ? "bg-paper-3 text-ink-2" : "bg-clay-tint text-clay"}`}>{warn}</div>
      ) : null}

      <div className="mt-6 flex flex-wrap justify-end gap-2.5">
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
