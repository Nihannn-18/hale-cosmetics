"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ActionDialog } from "@/components/action-dialog";
import { textLink } from "@/components/button-styles";
import { SavedNotice, SelectField, TextAreaField } from "@/components/form-controls";
import { TextField } from "@/components/text-field";
import {
  actionButtonLabel,
  actionTone,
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
import { whatsAppLink } from "@/lib/order-actions";

const BUTTON = "inline-flex min-h-11 items-center justify-center rounded-md border px-5 text-[12px] uppercase tracking-[0.14em] transition-colors duration-(--motion-micro) ease-hale disabled:opacity-60";
const TONES = {
  primary: `${BUTTON} border-espresso-900 bg-espresso-900 text-ivory hover:bg-espresso-800`,
  danger: `${BUTTON} border-clay-500/45 text-clay-700 hover:border-clay-500`,
  plain: `${BUTTON} border-espresso-900/25 hover:border-espresso-900/60`,
} as const;

type ViewProps = {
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
  message: string | null;
  whatsAppHref: string | null;
  onOpen: (action: AppointmentAction) => void;
  onClose: () => void;
  onField: (field: keyof ActionForm, value: string) => void;
  onConfirm: () => void;
};

// The fields of the dialog that is open: a date and a time (and which person or room) for a time, or a reason. The design's
// "Staff" and "Room" are one choice here, because an appointment holds one resource.
function Fields({ open, form, errors, resources, onField }: Pick<ViewProps, "form" | "errors" | "resources" | "onField"> & { open: AppointmentAction }) {
  const fields = ACTION_DIALOGS[open].fields;
  const reschedule = open === "RESCHEDULE";

  return (
    <>
      {fields.includes("when") ? (
        <>
          <TextField label={reschedule ? "New date" : "Date"} name="date" type="date" value={form.date} onChange={(event) => onField("date", event.target.value)} />
          <TextField
            label={reschedule ? "New time" : "Time"}
            name="time"
            type="time"
            value={form.time}
            onChange={(event) => onField("time", event.target.value)}
            error={errors.start}
          />
        </>
      ) : null}
      {fields.includes("resource") && resources.length > 0 ? (
        <SelectField label="Staff or room" name="resourceId" value={form.resourceId} onChange={(event) => onField("resourceId", event.target.value)} error={errors.resourceId}>
          {resources.map((resource) => (
            <option key={resource.id} value={String(resource.id)}>
              {`${resource.name} (${resource.type === "STAFF" ? "staff" : "room"})`}
            </option>
          ))}
        </SelectField>
      ) : null}
      {fields.includes("reason") ? (
        <TextAreaField
          label={open === "CANCEL" ? "Reason (required)" : "Reason"}
          name="reason"
          value={form.reason}
          onChange={(event) => onField("reason", event.target.value)}
          error={errors.reason}
        />
      ) : null}
    </>
  );
}

// The owner's buttons on an appointment: the moves the API allows (Confirm dark, Reject and Cancel in clay), the pre-filled
// WhatsApp chat, and the dialog of the move that was pressed. The part without hooks, so its handlers can be tested.
export function AppointmentActionsView({ actions, open, form, errors, resources, busy, clash, error, message, whatsAppHref, onOpen, onClose, onField, onConfirm }: ViewProps) {
  const dialog = open ? ACTION_DIALOGS[open] : null;

  return (
    <div>
      {message ? <SavedNotice>{message}</SavedNotice> : null}
      <div className="flex flex-wrap items-center gap-[10px]">
        {orderedActions(actions).map((action) => (
          <button key={action} type="button" disabled={busy} onClick={() => onOpen(action)} className={TONES[actionTone(action)]}>
            {actionButtonLabel(action)}
          </button>
        ))}
        {whatsAppHref ? (
          <a href={whatsAppHref} target="_blank" rel="noopener noreferrer" className={textLink}>
            Message on WhatsApp
          </a>
        ) : null}
      </div>
      {open && dialog ? (
        <ActionDialog
          open
          title={dialog.title}
          body={dialog.body}
          confirmLabel={dialog.confirmLabel}
          keepLabel={open === "CANCEL" ? "Keep appointment" : "Cancel"}
          tone={dialog.tone}
          busy={busy}
          clash={clash}
          error={error}
          onConfirm={onConfirm}
          onCancel={onClose}
        >
          <Fields open={open} form={form} errors={errors} resources={resources} onField={onField} />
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
  const [open, setOpen] = useState<AppointmentAction | null>(null);
  const [form, setForm] = useState<ActionForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<ActionErrors>({});
  const [busy, setBusy] = useState(false);
  const [clash, setClash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function openDialog(action: AppointmentAction) {
    setForm(startingForm(action, appointment, resources));
    setErrors({});
    setClash(null);
    setError(null);
    setMessage(null);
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
      setMessage(actionDoneMessage(open));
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
      actions={appointment.actions}
      open={open}
      form={form}
      errors={errors}
      resources={resources}
      busy={busy}
      clash={clash}
      error={error}
      message={message}
      whatsAppHref={whatsAppLink(appointment.customer.phone, appointment.customer.fullName, appointment.refNo, "booking request")}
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
