"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ActionDialog } from "@/components/ui/dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import {
  actionButtonLabel,
  actionNote,
  actionTone,
  closedNote,
  orderedActions,
  type AdminAppointment,
  type AdminResource,
  type AppointmentAction,
} from "@/lib/admin-appointments";
import {
  ACTION_DIALOGS,
  actionDoneMessage,
  prepareAction,
  sendAppointmentAction,
  type ActionErrors,
  type ActionForm,
} from "@/lib/appointment-actions";
import { colomboClock, colomboDate } from "@/lib/booking-time";
import type { AppointmentStatus } from "@/lib/booking";
import { useTransientNotice } from "@/lib/use-transient-notice";

// The board's buttons: full-width 44 px pills with the words at the left. The first move of a status is the dark one; the others are white
// with a hairline that turns ink when the pointer is on them.
const BUTTON = "press h-action w-full rounded-pill px-[18px] text-left text-[15px] font-medium focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-60";
const TONES = {
  primary: `${BUTTON} bg-ink text-paper hover:bg-graphite`,
  plain: `${BUTTON} border border-line-1 bg-paper text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink`,
} as const;

type ViewProps = {
  status: AppointmentStatus;
  // What the API says the appointment may do next. The buttons are exactly these, so the lifecycle lives in one place.
  actions: AppointmentAction[];
  // The dialog that is open, if any.
  open: AppointmentAction | null;
  form: ActionForm;
  errors: ActionErrors;
  resources: AdminResource[];
  // The move being sent right now: every button waits for it.
  busy: boolean;
  clash: string | null;
  error: string | null;
  // The notice that says a move worked.
  notice: { message: string; visible: boolean };
  onOpen: (action: AppointmentAction) => void;
  onClose: () => void;
  onField: (field: keyof ActionForm, value: string) => void;
  onConfirm: () => void;
};

// The fields of the dialog that is open: a day and a time side by side (and which person or room) for a time, or a reason. The board's
// "Staff" and "Room" are one choice here, because an appointment holds one resource. A clash (rule R3) turns the time's label and line
// clay, as the board draws it.
function Fields({ open, form, errors, resources, clash, onField }: Pick<ViewProps, "form" | "errors" | "resources" | "onField"> & { open: AppointmentAction; clash: boolean }) {
  const dialog = ACTION_DIALOGS[open];

  return (
    <>
      {dialog.fields.includes("when") ? (
        <div className="grid gap-3.5 min-[420px]:grid-cols-2">
          <TextField label="Day" name="date" type="date" value={form.date} onChange={(event) => onField("date", event.target.value)} />
          <TextField
            label="Time"
            name="time"
            type="time"
            value={form.time}
            onChange={(event) => onField("time", event.target.value)}
            error={errors.start}
            flagged={clash}
          />
        </div>
      ) : null}
      {dialog.fields.includes("resource") && resources.length > 0 ? (
        <SelectField
          label="Staff or room"
          name="resourceId"
          value={form.resourceId}
          onChange={(event) => onField("resourceId", event.target.value)}
          error={errors.resourceId}
          hint="The list comes from the staff and rooms you set up. The clash check runs against whichever you pick."
        >
          {resources.map((resource) => (
            <option key={resource.id} value={String(resource.id)}>
              {`${resource.name} (${resource.type === "STAFF" ? "staff" : "room"})`}
            </option>
          ))}
        </SelectField>
      ) : null}
      {dialog.fields.includes("reason") ? (
        <TextAreaField
          label={dialog.reasonLabel ?? "Reason"}
          name="reason"
          rows={3}
          value={form.reason}
          onChange={(event) => onField("reason", event.target.value)}
          error={errors.reason}
        />
      ) : null}
    </>
  );
}

// The owner's buttons on an appointment (the "What you can do" card of Admin-v2-Core): the moves the API allows, each a full-width pill,
// or the board's sentence when there are none; the small print under them; the notice that says a move worked; and the dialog of the
// move that was pressed. The part without hooks, so its handlers can be tested.
export function AppointmentActionsView({ status, actions, open, form, errors, resources, busy, clash, error, notice, onOpen, onClose, onField, onConfirm }: ViewProps) {
  const dialog = open ? ACTION_DIALOGS[open] : null;
  const moves = orderedActions(actions);

  return (
    <div>
      <Notice message={notice.message} visible={notice.visible} tone="app" placement="top-center" />
      <div className="flex flex-col gap-2.5">
        {moves.map((action) => (
          <button key={action} type="button" disabled={busy} onClick={() => onOpen(action)} className={TONES[actionTone(action)]}>
            {actionButtonLabel(action)}
          </button>
        ))}
        {moves.length === 0 ? <div className="rounded-card bg-paper-3 px-4 py-3.5 text-[14px] leading-[22px] text-ink-2">{closedNote(status)}</div> : null}
      </div>
      <p className="mt-4 text-[13px] leading-5 text-ink-3">{actionNote(status)}</p>
      {open && dialog ? (
        <ActionDialog
          open
          title={dialog.title}
          body={dialog.body}
          confirmLabel={dialog.confirmLabel}
          keepLabel={dialog.keepLabel}
          tone={dialog.tone === "clay" ? "clay" : "ink"}
          icon={dialog.icon}
          warn={dialog.warn}
          busy={busy}
          clash={clash}
          error={error}
          onConfirm={onConfirm}
          onCancel={onClose}
        >
          <Fields open={open} form={form} errors={errors} resources={resources} clash={clash !== null} onField={onField} />
        </ActionDialog>
      ) : null}
    </div>
  );
}

const EMPTY_FORM: ActionForm = { date: "", time: "", resourceId: "", reason: "" };

// What a dialog starts with: the time that was asked for (or, to reschedule, the confirmed one) and the resource it is on, or
// for a confirmation the first staff member, which is what the API would use.
function startingForm(action: AppointmentAction, appointment: AdminAppointment, resources: AdminResource[]): ActionForm {
  const reschedule = action === "RESCHEDULE";
  const start = reschedule ? (appointment.confirmedStart ?? appointment.requestedStart) : appointment.requestedStart;
  const resource = reschedule ? appointment.resource : resources.find((candidate) => candidate.type === "STAFF") ?? resources[0];
  return { ...EMPTY_FORM, date: colomboDate(start), time: colomboClock(start), resourceId: resource ? String(resource.id) : "" };
}

// Sends a move and then asks the server for the page again, either way: it then shows what the API now says (the new status
// and buttons, or the sign-in page if the login ended), so what is on screen is never a guess. A clash (rule R3) keeps the
// dialog open with the API's warning, so the owner can choose another time or resource.
export function AppointmentActions({ appointment, resources }: { appointment: AdminAppointment; resources: AdminResource[] }) {
  const router = useRouter();
  const notice = useTransientNotice();
  const [open, setOpen] = useState<AppointmentAction | null>(null);
  const [form, setForm] = useState<ActionForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<ActionErrors>({});
  const [busy, setBusy] = useState(false);
  const [clash, setClash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function openDialog(action: AppointmentAction) {
    setForm(startingForm(action, appointment, resources));
    setErrors({});
    setClash(null);
    setError(null);
    setOpen(action);
  }

  async function confirm() {
    if (busy || open === null) return;
    const prepared = prepareAction(open, form);
    if (!prepared.ok) {
      setErrors(prepared.errors);
      return;
    }

    setBusy(true);
    setErrors({});
    setClash(null);
    setError(null);
    const result = await sendAppointmentAction(appointment.id, open, prepared.body);
    setBusy(false);

    if (result.ok) {
      notice.show(actionDoneMessage(open));
      setOpen(null);
      router.refresh();
      return;
    }
    if (result.sessionEnded) {
      setOpen(null);
      router.refresh();
      return;
    }
    setErrors(result.fieldErrors);
    if (result.clash) setClash(result.message);
    else if (Object.keys(result.fieldErrors).length === 0) setError(result.message);
    // A move the API refuses because of the appointment's state (409) means the page is out of date: show it again.
    if (!result.clash && Object.keys(result.fieldErrors).length === 0) router.refresh();
  }

  return (
    <AppointmentActionsView
      status={appointment.status}
      actions={appointment.actions}
      open={open}
      form={form}
      errors={errors}
      resources={resources}
      busy={busy}
      clash={clash}
      error={error}
      notice={{ message: notice.message, visible: notice.visible }}
      onOpen={openDialog}
      onClose={() => setOpen(null)}
      onField={(field, value) => {
        setForm((current) => ({ ...current, [field]: value }));
        setErrors((current) => ({ ...current, [field === "date" || field === "time" ? "start" : field]: undefined }));
      }}
      onConfirm={confirm}
    />
  );
}
