"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { AdminCard } from "@/components/admin-card";
import { ActionDialog } from "@/components/ui/dialog";
import { TextAreaField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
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
import { useTransientNotice } from "@/lib/use-transient-notice";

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
  // The notice that says it worked.
  notice: { message: string; visible: boolean };
  error: string | null;
  revokeOpen: boolean;
  revokeReason: string;
  revokeError: string | null;
  onChoose: (outcome: ConsultationOutcome) => void;
  onNotes: (text: string) => void;
  onSave: () => void;
  onDiscard: () => void;
  onOpenRevoke: () => void;
  onCloseRevoke: () => void;
  onRevokeReason: (text: string) => void;
  onConfirmRevoke: () => void;
};

// A chosen outcome is drawn in its own colour, as the board draws it: green for Suitable, clay for Not suitable, grey for Follow-up needed.
const CHOSEN: Record<ConsultationOutcome, string> = {
  SUITABLE: "border-green bg-green-tint text-green",
  NOT_SUITABLE: "border-clay bg-clay-tint text-clay",
  FOLLOW_UP: "border-ink-2 bg-paper-3 text-ink-2",
};

// What choosing an outcome does to the customer's treatment pages (rule R1). The board's tick boxes for which treatments to open have no
// place here: the API opens or closes treatments as a whole, and the website sends the customer no message.
const OUTCOME_HINT: Record<ConsultationOutcome, string> = {
  SUITABLE: "The treatment pages open for this customer, and they can request a treatment.",
  NOT_SUITABLE: "The treatment pages stay closed for this customer.",
  FOLLOW_UP: "A new consultation is needed before the treatment pages open.",
};

const ABOUT = "This is what opens or closes the treatment pages for this customer.";
const NOTE_BOX = "rounded-card bg-paper-3 px-4 py-3.5 text-[14px] leading-[22px] text-ink-2";

// The Consultation outcome card of the Appointment detail board (rule R1): three outcomes to choose from, a note for the record, Save the
// outcome and Discard, and a clay link to revoke. Only a consultation has an outcome, and only the API says when one may be recorded. A
// treatment shows whether the customer may request one. The part without hooks, so its handlers can be tested.
export function OutcomePanelView(props: ViewProps) {
  const { type, status, record, eligibility, canRecord, chosen, notes, errors, busy, notice, error } = props;

  if (type === "TREATMENT") {
    return (
      <AdminCard title="Treatment eligibility">
        <div className="px-[18px] py-4">
          <p className="text-[14px] leading-[22px]">{eligibilityText(eligibility)}</p>
          {eligibility.eligible && eligibility.decidedAt ? (
            <p className="mt-2 text-[13px] text-ink-3">{`Outcome recorded ${formatDate(eligibility.decidedAt)}`}</p>
          ) : null}
          <p className="mt-3.5 text-[13px] leading-5 text-ink-3">Outcomes are recorded on the customer&apos;s consultation.</p>
        </div>
      </AdminCard>
    );
  }

  return (
    <AdminCard title="Consultation outcome" note={ABOUT}>
      <Notice message={notice.message} visible={notice.visible} tone="app" placement="top-center" />
      <div className="p-[18px]">
        {canRecord ? (
          <>
            <div className="text-[13px] font-semibold text-ink-2" id="outcome-label">
              Outcome
            </div>
            <div role="radiogroup" aria-labelledby="outcome-label" className="mt-2.5 flex flex-wrap gap-2.5">
              {OUTCOME_CHOICES.map((choice) => {
                const selected = chosen === choice.outcome;
                return (
                  <button
                    key={choice.outcome}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => props.onChoose(choice.outcome)}
                    className={`press h-action rounded-pill border px-4 text-[14px] font-medium transition-colors duration-(--t-state) ease-linear focus-visible:focus-ring ${
                      selected ? CHOSEN[choice.outcome] : "border-line-2 bg-paper text-ink-2 hover:border-ink"
                    }`}
                  >
                    {choice.label}
                  </button>
                );
              })}
            </div>
            {errors.outcome ? (
              <p role="alert" className="mt-2.5 text-[13px] text-clay">
                {errors.outcome}
              </p>
            ) : null}
            {chosen ? <p className="mt-2.5 text-[13px] leading-5 text-ink-3">{OUTCOME_HINT[chosen]}</p> : null}

            <div className="mt-5">
              <TextAreaField
                label="Note for the record"
                name="notes"
                rows={3}
                placeholder="Not shown to the customer"
                value={notes}
                onChange={(event) => props.onNotes(event.target.value)}
                error={errors.notes}
              />
            </div>
            {error ? (
              <p role="alert" className="mt-3 text-[13px] text-clay">
                {error}
              </p>
            ) : null}
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={props.onSave}
                className="press h-action rounded-pill bg-ink px-5 text-[15px] font-medium text-paper hover:bg-graphite focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? "Saving…" : "Save the outcome"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={props.onDiscard}
                className="press h-action rounded-pill border border-line-1 bg-paper px-5 text-[15px] font-medium text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring disabled:opacity-60"
              >
                Discard
              </button>
            </div>
          </>
        ) : record ? (
          <div>
            <p className="text-[14px] leading-[22px]">
              <span className="text-ink-3">Outcome </span>
              {outcomeLabel(record.outcome)}
              <span className="text-ink-3">{` · recorded ${formatDate(record.createdAt)}`}</span>
            </p>
            {record.notes ? <p className="mt-3 whitespace-pre-line text-[14px] leading-[22px] text-ink-2">{record.notes}</p> : null}
            {record.revoked ? (
              <p className="mt-3 text-[13px] text-clay">{`Revoked${record.revokedReason ? ` — ${record.revokedReason}` : ""}`}</p>
            ) : null}
            <p className="mt-3 text-[13px] text-ink-3">{eligibilityText(eligibility)}</p>
            {error ? (
              <p role="alert" className="mt-3 text-[13px] text-clay">
                {error}
              </p>
            ) : null}
            {!record.revoked ? (
              <button
                type="button"
                onClick={props.onOpenRevoke}
                className="link-draw mt-4 inline-flex items-center text-[14px] font-medium text-clay focus-visible:focus-ring pointer-coarse:min-h-11"
              >
                Revoke consultation eligibility
              </button>
            ) : null}
          </div>
        ) : (
          <div className={NOTE_BOX}>
            {status === "REQUESTED"
              ? "The outcome can be recorded once the appointment is confirmed. Until then the customer's treatment pages stay locked."
              : "No outcome is recorded for a consultation that was rejected or cancelled."}
          </div>
        )}
      </div>

      {props.revokeOpen ? (
        <ActionDialog
          open
          title="Revoke consultation eligibility"
          body="The customer will need a new consultation before requesting treatments. A reason is required."
          confirmLabel="Revoke eligibility"
          keepLabel="Leave it"
          tone="clay"
          icon="cross"
          busy={busy}
          clash={null}
          error={props.revokeError}
          onConfirm={props.onConfirmRevoke}
          onCancel={props.onCloseRevoke}
        >
          <TextAreaField
            label="Why, for your own records (required)"
            name="revokeReason"
            rows={3}
            value={props.revokeReason}
            onChange={(event) => props.onRevokeReason(event.target.value)}
            error={errors.reason}
          />
        </ActionDialog>
      ) : null}
    </AdminCard>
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
  const notice = useTransientNotice();
  const [error, setError] = useState<string | null>(null);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState("");
  const [revokeError, setRevokeError] = useState<string | null>(null);

  async function save() {
    if (busy) return;
    const problems = checkOutcome(chosen, notes);
    setErrors(problems);
    setError(null);
    if (chosen === null || Object.keys(problems).length > 0) return;

    setBusy(true);
    const result = await recordOutcome(appointment.id, chosen, notes);
    setBusy(false);
    if (result.ok) {
      notice.show(outcomeSavedMessage(chosen));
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
      notice.show(REVOKED_MESSAGE);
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
      notice={{ message: notice.message, visible: notice.visible }}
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
      onDiscard={() => {
        setChosen(null);
        setNotes("");
        setErrors({});
        setError(null);
      }}
      onOpenRevoke={() => {
        setRevokeReason("");
        setRevokeError(null);
        setErrors({});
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
