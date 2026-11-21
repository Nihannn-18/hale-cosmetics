"use client";

import { useState } from "react";

import { primaryButton } from "@/components/button-styles";
import { AppointmentStatusCard } from "@/components/appointment-status-card";
import { OrderStatusCard } from "@/components/order-status-card";
import { TextField } from "@/components/text-field";
import { business } from "@/lib/business";
import { keepFound, submitTrack, type LookupResult, type TrackFieldErrors } from "@/lib/track";

type ViewProps = {
  reference: string;
  phone: string;
  errors: TrackFieldErrors;
  searching: boolean;
  outcome: LookupResult | null;
  onReference: (value: string) => void;
  onPhone: (value: string) => void;
  onSubmit: () => void;
};

// A clay-tinted box, as in the design's "no order matches" state. A failure (the server is down, too many tries) uses the
// same box with its own words, so a problem is never mistaken for "no such order".
function Notice({ children }: { children: React.ReactNode }) {
  return <div className="mt-[26px] max-w-[420px] rounded-md border border-clay-500/40 bg-clay-500/5 px-[22px] py-5">{children}</div>;
}

// What the Track an order page shows below its text: the two fields, the button, and the result. The form is a plain
// post form that this page always stops before it is sent, so nothing typed (a phone number) can ever end up in the
// address, even if the page had not finished loading when someone pressed Enter.
export function TrackFormView({ reference, phone, errors, searching, outcome, onReference, onPhone, onSubmit }: ViewProps) {
  return (
    <div>
      <form
        method="post"
        noValidate
        aria-busy={searching || undefined}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
        className="mt-[30px] grid max-w-[420px] gap-5"
      >
        <TextField
          label="Reference number"
          name="reference"
          value={reference}
          onChange={(event) => onReference(event.target.value)}
          placeholder="ORD-000000"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          error={errors.reference}
          flagged={outcome?.status === "notfound"}
        />
        <TextField
          label="Phone number"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(event) => onPhone(event.target.value)}
          placeholder="07x xxx xxxx"
          error={errors.phone}
        />
        <button type="submit" disabled={searching} className={`${primaryButton} w-full disabled:opacity-60`}>
          {searching ? "Finding…" : "Find my order"}
        </button>
      </form>

      <div aria-live="polite">
        {outcome?.status === "notfound" ? (
          <Notice>
            <div className="text-[14px] text-clay-700">{`No ${outcome.subject} matches that reference and phone number.`}</div>
            <div className="mt-[6px] text-[13px] text-espresso-900/68">{`Check the reference on your confirmation, or call us on ${business.phone}.`}</div>
          </Notice>
        ) : null}
        {outcome?.status === "error" ? (
          <Notice>
            <div className="text-[14px] text-clay-700">{outcome.message}</div>
          </Notice>
        ) : null}
        {outcome?.status === "found" ? <OrderStatusCard order={outcome.order} /> : null}
        {outcome?.status === "foundBooking" ? <AppointmentStatusCard booking={outcome.booking} /> : null}
      </div>
    </div>
  );
}

// The Track an order form. It looks the order up from the browser, so the API's limit of ten lookups a minute counts each
// visitor on their own address. Editing a field takes away a miss or a failure (the red line is about the last try), but
// keeps an order or a booking that was found.
export function TrackForm({ initialReference = "" }: { initialReference?: string }) {
  const [reference, setReference] = useState(initialReference);
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<TrackFieldErrors>({});
  const [searching, setSearching] = useState(false);
  const [outcome, setOutcome] = useState<LookupResult | null>(null);

  async function send() {
    if (searching) return;
    setOutcome(null);
    setSearching(true);
    const submission = await submitTrack({ reference, phone });
    setSearching(false);
    if (submission.kind === "invalid") {
      setErrors(submission.errors);
      return;
    }
    setErrors({});
    setOutcome(submission.result);
  }

  const dropMiss = () => setOutcome(keepFound);

  return (
    <TrackFormView
      reference={reference}
      phone={phone}
      errors={errors}
      searching={searching}
      outcome={outcome}
      onReference={(value) => {
        setReference(value);
        setErrors((current) => ({ ...current, reference: undefined }));
        dropMiss();
      }}
      onPhone={(value) => {
        setPhone(value);
        setErrors((current) => ({ ...current, phone: undefined }));
        dropMiss();
      }}
      onSubmit={send}
    />
  );
}
