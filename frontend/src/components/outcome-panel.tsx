"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ActionDialog } from "@/components/action-dialog";
import { SavedNotice, TextAreaField } from "@/components/form-controls";
import {
  eligibilityText,
  outcomeLabel,
  type AdminAppointment,
  type ConsultationOutcome,
  type ConsultationRecord,
} from "@/lib/admin-appointments";
import type { AppointmentStatus, AppointmentType } from "@/lib/booking";
import {
  OUTCOME_CHOICES,
  REVOKED_MESSAGE,
  checkOutcome,
  checkRevoke,
  outcomeSavedMessage,
  recordOutcome,
  revokeOutcome,
  type OutcomeErrors,
} from "@/lib/consultation-outcome";
import { formatDate } from "@/lib/order-status";

const SECTION = "border-b border-hairline pb-3 text-[11px] uppercase tracking-[0.18em] text-espresso-900/45";

type ViewProps = {
  type: AppointmentType;
  status: AppointmentStatus;
  record: ConsultationRecord | undefined;
  eligibility: AdminAppointment["eligibility"];
  // The API says an outcome may be recorded now (a consultation that is Confirmed or Completed and has none).
  canRecord: boolean;
  chosen: ConsultationOutcome | null;
  notes: string;
  errors: OutcomeErrors;
  busy: boolean;
  message: string | null;
  error: string | null;
  revokeOpen: boolean;
  revokeReason: string;
  revokeError: string | null;
  onChoose: (outcome: ConsultationOutcome) => void;
  onNotes: (text: string) => void;
  onSave: () => void;
  onOpenRevoke: () => void;
  onCloseRevoke: () => void;
  onRevokeReason: (text: string) => void;
  onConfirmRevoke: () => void;
};

// The Consultation outcome column of the Appointment detail design (rule R1): three outcomes to choose from, Notes, Save outcome
// and a clay link to revoke. Only a consultation has an outcome, and only the API says when one may be recorded. A treatment
// shows whether the customer may request one. The part without hooks, so its handlers can be tested.
export function OutcomePanelView(props: ViewProps) {
  const { type, status, record, eligibility, canRecord, chosen, notes, errors, busy, message, error } = props;

  if (type === "TREATMENT") {
    return (
      <div>
        <div className={SECTION}>Treatment eligibility</div>
        <p className="mt-[18px] text-[14px]">{eligibilityText(eligibility)}</p>
        {eligibility.eligible && eligibility.decidedAt ? (
          <p className="mt-2 text-[13px] text-espresso-900/60">{`Outcome recorded ${formatDate(eligibility.decidedAt)}`}</p>
        ) : null}
        <p className="mt-4 text-[13px] text-espresso-900/60">Outcomes are recorded on the customer&apos;s consultation.</p>
      </div>
    );
  }

  return (
    <div>
      <div className={SECTION}>Consultation outcome</div>
      {message ? (
        <div className="mt-[18px]">
          <SavedNotice>{message}</SavedNotice>
        </div>
      ) : null}

      {canRecord ? (
        <>
          <div role="radiogroup" aria-label="Outcome" className="mt-[18px] flex flex-col gap-[10px]">
            {OUTCOME_CHOICES.map((choice) => {
              const selected = chosen === choice.outcome;
              return (
                <button
                  key={choice.outcome}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => props.onChoose(choice.outcome)}
                  className={`flex min-h-[46px] items-center gap-[11px] rounded-md border px-[14px] text-left text-[14px] transition-colors duration-(--motion-micro) ease-hale ${
                    selected ? "border-champagne-500" : "border-espresso-900/18"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`grid size-4 flex-none place-items-center rounded-full border ${selected ? "border-champagne-500" : "border-espresso-900/35"}`}
                  >
                    <span className={`size-2 rounded-full ${selected ? "bg-champagne-500" : "bg-transparent"}`} />
                  </span>
                  {choice.label}
                </button>
              );
            })}
          </div>
          {errors.outcome ? (
            <p role="alert" className="mt-[10px] text-[12px] text-clay-500">
              {errors.outcome}
            </p>
          ) : null}
          <div className="mt-5">
            <TextAreaField
              label="Notes"
              name="notes"
              rows={5}
              placeholder="What you observed and advised"
              hint="Only you can see these notes."
              value={notes}
              onChange={(event) => props.onNotes(event.target.value)}
              error={errors.notes}
            />
          </div>
          {error ? (
            <p role="alert" className="mt-3 text-[13px] text-clay-700">
              {error}
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={props.onSave}
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-espresso-900 px-5 text-[12px] uppercase tracking-[0.14em] text-ivory transition-colors duration-(--motion-micro) ease-hale hover:bg-espresso-800 disabled:opacity-60"
            >
              {busy ? "Saving…" : "Save outcome"}
            </button>
          </div>
        </>
      ) : record ? (
        <div className="mt-[18px]">
          <p className="text-[14px]">
            <span className="text-espresso-900/60">Outcome </span>
            {outcomeLabel(record.outcome)}
            <span className="text-espresso-900/60">{` · recorded ${formatDate(record.createdAt)}`}</span>
          </p>
          {record.notes ? <p className="mt-3 whitespace-pre-line text-[14px] leading-[1.7] text-espresso-900/74">{record.notes}</p> : null}
          {record.revoked ? (
            <p className="mt-3 text-[13px] text-clay-700">{`Revoked${record.revokedReason ? ` — ${record.revokedReason}` : ""}`}</p>
          ) : null}
          <p className="mt-3 text-[13px] text-espresso-900/60">{eligibilityText(eligibility)}</p>
          {error ? (
            <p role="alert" className="mt-3 text-[13px] text-clay-700">
              {error}
            </p>
          ) : null}
          {!record.revoked ? (
            <button
              type="button"
              onClick={props.onOpenRevoke}
              className="mt-4 inline-flex min-h-11 items-center border-b border-clay-500/40 px-1 text-[12px] text-clay-700 transition-colors duration-(--motion-micro) ease-hale hover:border-clay-500"
            >
              Revoke consultation eligibility
            </button>
          ) : null}
        </div>
      ) : (
        <p className="mt-[18px] text-[14px] text-espresso-900/62">
          {status === "REQUESTED"
            ? "An outcome can be recorded once the consultation is confirmed."
            : "No outcome is recorded for a consultation that was rejected or cancelled."}
        </p>
      )}

      {props.revokeOpen ? (
        <ActionDialog
          open
          title="Revoke consultation eligibility"
          body="The customer will need a new consultation before requesting treatments. A reason is required."
          confirmLabel="Revoke eligibility"
          keepLabel="Cancel"
          tone="clay"
          busy={busy}
          clash={null}
          error={props.revokeError}
          onConfirm={props.onConfirmRevoke}
          onCancel={props.onCloseRevoke}
        >
          <TextAreaField
            label="Reason (required)"
            name="revokeReason"
            value={props.revokeReason}
            onChange={(event) => props.onRevokeReason(event.target.value)}
            error={errors.reason}
          />
        </ActionDialog>
      ) : null}
    </div>
  );
}

// Records the owner's outcome, or revokes it, and then asks the server for the page again, either way: it then shows what the
// API now says (the record, the customer's eligibility), so what is on screen is never a guess.
export function OutcomePanel({ appointment }: { appointment: AdminAppointment }) {
  const router = useRouter();
  const [chosen, setChosen] = useState<ConsultationOutcome | null>(null);
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<OutcomeErrors>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState("");
  const [revokeError, setRevokeError] = useState<string | null>(null);

  async function save() {
    if (busy) return;
    const problems = checkOutcome(chosen, notes);
    setErrors(problems);
    setError(null);
    setMessage(null);
    if (chosen === null || Object.keys(problems).length > 0) return;

    setBusy(true);
    const result = await recordOutcome(appointment.id, chosen, notes);
    setBusy(false);
    if (result.ok) {
      setMessage(outcomeSavedMessage(chosen));
      setChosen(null);
      setNotes("");
    } else {
      setErrors(result.fieldErrors);
      if (Object.keys(result.fieldErrors).length === 0) setError(result.message);
    }
    router.refresh();
  }

  async function confirmRevoke() {
    const record = appointment.consultationRecord;
    if (busy || !record) return;
    const problems = checkRevoke(revokeReason);
    setErrors(problems);
    setRevokeError(null);
    if (Object.keys(problems).length > 0) return;

    setBusy(true);
    const result = await revokeOutcome(record.id, revokeReason);
    setBusy(false);
    if (result.ok) {
      setRevokeOpen(false);
      setRevokeReason("");
      setMessage(REVOKED_MESSAGE);
    } else {
      setErrors(result.fieldErrors);
      if (Object.keys(result.fieldErrors).length === 0) setRevokeError(result.message);
    }
    router.refresh();
  }

  return (
    <OutcomePanelView
      type={appointment.type}
      status={appointment.status}
      record={appointment.consultationRecord}
      eligibility={appointment.eligibility}
      canRecord={appointment.canRecordOutcome}
      chosen={chosen}
      notes={notes}
      errors={errors}
      busy={busy}
      message={message}
      error={error}
      revokeOpen={revokeOpen}
      revokeReason={revokeReason}
      revokeError={revokeError}
      onChoose={(outcome) => {
        setChosen(outcome);
        setErrors((current) => ({ ...current, outcome: undefined }));
      }}
      onNotes={(text) => {
        setNotes(text);
        setErrors((current) => ({ ...current, notes: undefined }));
      }}
      onSave={save}
      onOpenRevoke={() => {
        setRevokeReason("");
        setRevokeError(null);
        setErrors({});
        setMessage(null);
        setRevokeOpen(true);
      }}
      onCloseRevoke={() => setRevokeOpen(false)}
      onRevokeReason={(text) => {
        setRevokeReason(text);
        setErrors((current) => ({ ...current, reason: undefined }));
      }}
      onConfirmRevoke={confirmRevoke}
    />
  );
}
