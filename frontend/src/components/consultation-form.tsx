"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";

import { DateTimePicker } from "@/components/date-time-picker";
import { TextField } from "@/components/ui/fields";
import { PillButton } from "@/components/ui/pill-button";
import type { AppointmentResponse } from "@/lib/booking";
import { colomboNow, keepSlot, type ColomboNow } from "@/lib/booking-time";
import {
  requestConsultation,
  submitConsultation,
  type ConsultationErrors,
  type ConsultationField,
  type ConsultationValues,
} from "@/lib/consultation";
import { browserSessionStorage } from "@/lib/last-order";
import { saveLastBooking } from "@/lib/last-booking";
import { requestTreatment, submitTreatment } from "@/lib/treatment-request";

// Who is logged in, as far as this form cares: their name and email, shown instead of the contact fields.
export type ConsultationAccount = { fullName: string; email: string };

const EMPTY: ConsultationValues = { fullName: "", phone: "", email: "", concern: "", date: "", slot: "" };
const MAX_NOTE = 1000;

type ViewProps = {
  // A treatment request has no contact fields' heading and asks "Anything we should know?"; the consultation asks what would help.
  kind: "consultation" | "treatment";
  values: ConsultationValues;
  errors: ConsultationErrors;
  now: ColomboNow | null;
  account: ConsultationAccount | null;
  busy: boolean;
  formError?: string;
  onField: (field: "fullName" | "phone" | "email" | "concern", value: string) => void;
  onDate: (date: string) => void;
  onSlot: (slot: string) => void;
  onSubmit: () => void;
};

// The request form of the Consultation request and Treatment request boards (Public-v2-Booking): who it is from, a day and a time, a note,
// and Send the request. The form is a plain post form that this page always stops before it is sent, so nothing typed (a name, a phone
// number) can ever end up in the address. The note's counter says how much of the 1000 has been used; a note that is too long keeps what
// was typed (it is never cut) and says by how much.
export function ConsultationFormView({ kind, values, errors, now, account, busy, formError, onField, onDate, onSlot, onSubmit }: ViewProps) {
  const length = values.concern.length;
  const over = length > MAX_NOTE;
  const noteHeading = kind === "consultation" ? "What would you like help with?" : "Anything we should know?";

  return (
    <form
      method="post"
      noValidate
      aria-busy={busy || undefined}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="min-w-0 font-ui"
    >
      {kind === "consultation" ? (
        <>
          <h2 className="text-[20px] font-semibold leading-7">Who the consultation is for</h2>
          {account ? (
            <p className="mt-[18px] t-body">
              Requesting as <span className="font-medium">{account.fullName}</span> <span className="text-ink-3">{`(${account.email})`}</span>.
            </p>
          ) : (
            <div className="mt-[18px] grid grid-cols-2 gap-6 @max-[560px]/page:grid-cols-1 @max-[560px]/page:gap-5">
              <TextField
                label="Full name"
                name="fullName"
                autoComplete="name"
                placeholder="Your name"
                value={values.fullName}
                onChange={(event) => onField("fullName", event.target.value)}
                error={errors.fullName}
              />
              <TextField
                label="Phone number"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="07x xxx xxxx"
                value={values.phone}
                onChange={(event) => onField("phone", event.target.value)}
                error={errors.phone}
              />
              <div className="col-span-full">
                <TextField
                  label="Email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={values.email}
                  onChange={(event) => onField("email", event.target.value)}
                  error={errors.email}
                />
              </div>
            </div>
          )}
        </>
      ) : null}

      <div className={kind === "consultation" ? "mt-9" : ""}>
        <DateTimePicker now={now} date={values.date} slot={values.slot} onDate={onDate} onSlot={onSlot} dateError={errors.date} slotError={errors.slot} />
      </div>

      <h2 className="mt-9 text-[20px] font-semibold leading-7">
        <label htmlFor="request-note">{noteHeading}</label>
      </h2>
      <div className={`field-line mt-3 rounded-card border px-3.5 py-3 ${over || errors.concern ? "border-clay" : "border-line-2"}`}>
        <textarea
          id="request-note"
          name="concern"
          rows={5}
          placeholder="Optional"
          value={values.concern}
          aria-invalid={over || errors.concern ? true : undefined}
          aria-describedby="request-note-count"
          onChange={(event) => onField("concern", event.target.value)}
          className="w-full resize-y bg-transparent t-body text-ink outline-none placeholder:text-ink-3"
        />
      </div>
      <div id="request-note-count" className={`mt-2 flex items-center justify-between text-[14px] ${over ? "text-clay" : "text-ink-3"}`}>
        <span>{over ? "Over the limit" : "Optional"}</span>
        <span className={`font-ref ${over ? "font-semibold" : ""}`}>{`${length.toLocaleString("en-US")} / ${MAX_NOTE.toLocaleString("en-US")}`}</span>
      </div>
      {over ? (
        <p role="alert" className="animate-rise mt-2 t-small text-clay">
          {`That is ${length.toLocaleString("en-US")} characters. Take out ${(length - MAX_NOTE).toLocaleString("en-US")} and it will send.`}
        </p>
      ) : errors.concern ? (
        <p role="alert" className="animate-rise mt-2 t-small text-clay">
          {errors.concern}
        </p>
      ) : null}

      {formError ? (
        <p role="alert" className="animate-rise mt-7 rounded-card bg-clay-tint px-[18px] py-4 text-[15px] leading-[23px] text-clay">
          {formError}
        </p>
      ) : null}

      <div className="mt-[34px]">
        <PillButton type="submit" loading={busy}>
          {busy ? "Sending" : "Send the request"}
        </PillButton>
      </div>
      {kind === "treatment" ? (
        <p className="mt-4 max-w-[520px] t-small text-ink-3">Sending this does not book anything. It reaches the owner as a request, and we call you back.</p>
      ) : null}
    </form>
  );
}

// "2026-11-25|600": today in Colombo and the minute of it, as one string so the store's snapshot is stable between reads.
function readClock(): string {
  const now = colomboNow(new Date());
  return `${now.date}|${now.minutes}`;
}

// The page re-reads the clock every minute, so a time that passes while the form is open closes.
function subscribeToTheMinute(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
}

// The consultation form, which is also the treatment request form: with a treatmentId it asks for that treatment instead
// (a logged-in customer only, who has passed the consultation gate, rule R1 enforced by the API). It sends the request from the
// browser, so the API's limit of ten an hour counts each visitor on their own address. Editing a field takes away that
// field's problem. Once the request is received it holds still while the next page opens, so a second press cannot send a
// second request.
export function ConsultationForm({ account, treatmentId }: { account: ConsultationAccount | null; treatmentId?: number }) {
  const router = useRouter();
  const asGuest = account === null;
  const [values, setValues] = useState<ConsultationValues>(EMPTY);
  const [errors, setErrors] = useState<ConsultationErrors>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string>();

  // null on the server and while the page hydrates, so the calendar is never drawn for the wrong day.
  const clock = useSyncExternalStore(subscribeToTheMinute, readClock, () => null);
  const now = useMemo<ColomboNow | null>(() => {
    if (clock === null) return null;
    const [date, minutes] = clock.split("|");
    return { date, minutes: Number(minutes) };
  }, [clock]);

  function clearProblem(field: ConsultationField) {
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function send() {
    if (busy) return;
    setFormError(undefined);
    setBusy(true);
    const shared = {
      saveBooking: (appointment: AppointmentResponse) => saveLastBooking(appointment, browserSessionStorage()),
      goToSent: () => router.push("/consultation/sent"),
    };
    const submission =
      treatmentId === undefined
        ? await submitConsultation(values, asGuest, { send: (request) => requestConsultation(request), ...shared })
        : await submitTreatment(values, treatmentId, { send: (request) => requestTreatment(request), ...shared });
    if (submission.kind === "sent") return;

    setBusy(false);
    if (submission.kind === "invalid") {
      setErrors(submission.errors);
    } else {
      setErrors(submission.failure.fieldErrors);
      setFormError(submission.failure.formError);
    }
  }

  return (
    <ConsultationFormView
      kind={treatmentId === undefined ? "consultation" : "treatment"}
      values={values}
      errors={errors}
      now={now}
      account={account}
      busy={busy}
      formError={formError}
      onField={(field, value) => {
        setValues((current) => ({ ...current, [field]: value }));
        clearProblem(field);
      }}
      onDate={(date) => {
        // A time that has already passed on the new day cannot stay chosen.
        const keep = keepSlot(date, values.slot, now);
        setValues((current) => ({ ...current, date, slot: keep ? current.slot : "" }));
        clearProblem("date");
        if (!keep) clearProblem("slot");
      }}
      onSlot={(slot) => {
        setValues((current) => ({ ...current, slot }));
        clearProblem("slot");
      }}
      onSubmit={send}
    />
  );
}
