"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ActionDialog } from "@/components/action-dialog";
import { ActionDialog as ActionDialogV2, type DialogIcon } from "@/components/ui/dialog";
import { submitForm, type Dialog, type SaveResult } from "@/lib/stock-forms";

// What a dialog that saves a form has in common, wherever it is used (the Raw materials page, an invoice): the form's state and
// what pressing its button does, and the dialog the fields sit in.

// What every dialog's view is given: the form, what is wrong with it, the API's word for the whole form, and the handlers.
export type Shell<Form, Field extends string> = {
  form: Form;
  errors: Partial<Record<Field, string>>;
  // The API's words for the whole form, when no field is to blame.
  error: string | null;
  // The save is on its way: both buttons wait for it.
  busy: boolean;
  onField: <Key extends keyof Form>(field: Key, value: Form[Key]) => void;
  onConfirm: () => void;
  onClose: () => void;
};

export type ShellProps<Form, Field extends string> = Shell<Form, Field> & { words: Dialog };

// `tone` is clay for a move that says no (Void), as the designs draw it; every other dialog is dark.
export function DialogShell<Form, Field extends string>({
  words,
  tone = "dark",
  busy,
  error,
  onConfirm,
  onClose,
  children,
}: Pick<ShellProps<Form, Field>, "words" | "busy" | "error" | "onConfirm" | "onClose"> & { tone?: "dark" | "clay"; children: React.ReactNode }) {
  return (
    <ActionDialog
      open
      title={words.title}
      body={words.body}
      confirmLabel={words.confirmLabel}
      keepLabel="Cancel"
      tone={tone}
      busy={busy}
      clash={null}
      error={error}
      onConfirm={onConfirm}
      onCancel={onClose}
    >
      {children}
    </ActionDialog>
  );
}

// The v2 shell (Admin-v2-Core, Admin-v2-Billing): the dialog of the redesigned screens, with the round icon before the title, "Leave it" beside
// the move and, for a move that cannot be undone, a clay warning. The Raw materials dialogs stay on the first-round shell above until
// their own step (19), so a screen is never half one look and half the other.
export function DialogShellV2<Form, Field extends string>({
  words,
  tone = "ink",
  icon,
  warn,
  busy,
  error,
  onConfirm,
  onClose,
  children,
}: Pick<ShellProps<Form, Field>, "words" | "busy" | "error" | "onConfirm" | "onClose"> & {
  tone?: "ink" | "clay";
  icon: DialogIcon;
  warn?: string;
  children?: React.ReactNode;
}) {
  return (
    <ActionDialogV2
      open
      title={words.title}
      body={words.body}
      confirmLabel={words.confirmLabel}
      keepLabel="Leave it"
      tone={tone}
      icon={icon}
      warn={warn}
      busy={busy}
      clash={null}
      error={error}
      onConfirm={onConfirm}
      onCancel={onClose}
    >
      {children}
    </ActionDialogV2>
  );
}

// --- the state of an open dialog ---------------------------------------------------------------------------------------

export type Prepared<Body, Field extends string> = { ok: true; body: Body } | { ok: false; errors: Partial<Record<Field, string>> };

// The state of an open dialog and what pressing its button does: check, send, then act on what came of it. Saved: say so, close,
// and ask the server for the page again, so what is on screen is what the API now says. The login ended: close and ask again,
// which sends the owner to sign in. Refused: keep the dialog open with the API's words by the fields (or for the whole form),
// and ask again, because a refusal such as "only 50 g is in hand" means the page was out of date.
export function useSaveDialog<Form, Field extends string, Body>(options: {
  start: () => Form;
  prepare: (form: Form) => Prepared<Body, Field>;
  send: (body: Body) => Promise<SaveResult<Field>>;
  done: string;
  // Where "Purchase recorded" goes: the page's notice (each page keeps its own).
  notify: (message: string) => void;
  // Which problem is about which field of the form (the date's problem is the API's `purchaseDate`).
  errorKey: (field: keyof Form) => Field;
  onClose: () => void;
}): Shell<Form, Field> {
  const router = useRouter();
  const notify = options.notify;
  const [form, setForm] = useState<Form>(options.start);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setErrors({});
    setError(null);
    const outcome = await submitForm(options.prepare(form), options.send);
    setBusy(false);

    if (outcome.kind === "invalid") {
      setErrors(outcome.errors);
    } else if (outcome.kind === "saved") {
      notify(options.done);
      options.onClose();
      router.refresh();
    } else if (outcome.kind === "sessionEnded") {
      options.onClose();
      router.refresh();
    } else {
      setErrors(outcome.fieldErrors);
      setError(outcome.message);
      router.refresh();
    }
  }

  return {
    form,
    errors,
    error,
    busy,
    onField: (field, value) => {
      setForm((current) => ({ ...current, [field]: value }));
      setErrors((current) => ({ ...current, [options.errorKey(field)]: undefined }));
    },
    onConfirm: confirm,
    onClose: options.onClose,
  };
}
