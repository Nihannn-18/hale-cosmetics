"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";

import { formButton } from "@/components/button-styles";
import { DateTimePicker } from "@/components/date-time-picker";
import { TextField } from "@/components/text-field";
import { TextAreaField } from "@/components/form-controls";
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

type ViewProps = {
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

// What the Consultation request page shows below its text: who the request is from and what concerns them on the left, a date
// and a time on the right, and Send request. The form is a plain post form that this page always stops before it is sent, so
// nothing typed (a name, a phone number) can ever end up in the address.
export function ConsultationFormView({ values, errors, now, account, busy, formError, onField, onDate, onSlot, onSubmit }: ViewProps) {
  return (
    <form
      method="post"
      noValidate
      aria-busy={busy || undefined}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="mt-9 grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] items-start gap-[clamp(28px,4vw,56px)]"
    >
      <div className="grid min-w-0 gap-[22px]">
        {account ? (
          <p className="text-[15px] leading-[1.7]">
            Requesting as <span className="font-medium">{account.fullName}</span>{" "}
            <span className="text-espresso-900/55">{`(${account.email})`}</span>.
          </p>
        ) : (
          <>
            <TextField
              label="Full name"
              name="fullName"
              autoComplete="name"
              placeholder="Nethmi Perera"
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
            <TextField
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.lk"
              value={values.email}
              onChange={(event) => onField("email", event.target.value)}
              error={errors.email}
            />
          </>
        )}
        <TextAreaField
          label="What would you like help with?"
          name="concern"
          placeholder="A few words about your skin"
          value={values.concern}
          onChange={(event) => onField("concern", event.target.value)}
          error={errors.concern}
        />
      </div>

      <div className="min-w-0">
        <DateTimePicker
          now={now}
          date={values.date}
          slot={values.slot}
          onDate={onDate}
          onSlot={onSlot}
          dateError={errors.date}
          slotError={errors.slot}
        />
        {formError ? (
          <p role="alert" className="mt-5 text-[14px] text-clay-700">
            {formError}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className={`${formButton} mt-7`}>
          {busy ? "Sending…" : "Send request"}
        </button>
        <p className="mt-3 text-[12px] leading-[1.6] text-espresso-900/50">Nothing is reserved until we confirm.</p>
      </div>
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
