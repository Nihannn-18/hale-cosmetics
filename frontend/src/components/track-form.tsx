"use client";

import { useState } from "react";

import { AppointmentStatusCard } from "@/components/appointment-status-card";
import { OrderStatusCard } from "@/components/order-status-card";
import { TextField } from "@/components/ui/fields";
import { PillButton } from "@/components/ui/pill-button";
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

// "We could not find that" (Public-v2-Shopping, "Track", nothing found): a calm box that says what to check and where to ask.
function NotFound() {
  return (
    <div className="mt-7 flex flex-col items-center gap-3 rounded-card border border-line-1 px-8 py-12 text-center">
      <span className="inline-flex size-14 items-center justify-center rounded-pill bg-paper-3 text-ink-3">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <path d="M11 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12Z" />
          <path d="M15.4 15.4 20 20" />
        </svg>
      </span>
      <div className="text-[19px] font-semibold">We could not find that</div>
      <div className="max-w-[440px] t-body text-ink-3">
        Check the reference and the phone number. They have to be the ones on the order. If it still will not come up, ask us on WhatsApp —{" "}
        <a href={business.whatsappUrl} className="link-draw inline-flex items-center font-medium text-ink focus-visible:focus-ring pointer-coarse:min-h-11">
          {business.phone}
        </a>
        .
      </div>
    </div>
  );
}

// What the Track an order page shows below its text: the box with the two fields and the button, and the result. The form is a plain
// post form that this page always stops before it is sent, so nothing typed (a phone number) can ever end up in the address, even if the
// page had not finished loading when someone pressed Enter. A failure (the server is down, too many tries) is a clay box with its own
// words, so a problem is never mistaken for "not found".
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
        className="mt-8 rounded-card border border-line-1 p-7"
      >
        <div className="grid grid-cols-2 gap-6 @max-[560px]/page:grid-cols-1 @max-[560px]/page:gap-5">
          <TextField
            label="Reference"
            name="reference"
            mono
            value={reference}
            onChange={(event) => onReference(event.target.value)}
            placeholder="ORD-000123"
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
            placeholder="07XXXXXXXX"
            error={errors.phone}
          />
        </div>
        <div className="mt-6">
          <PillButton type="submit" loading={searching}>
            {searching ? "Finding…" : "Find my order"}
          </PillButton>
        </div>
      </form>

      <div aria-live="polite">
        {outcome?.status === "notfound" ? <NotFound /> : null}
        {outcome?.status === "error" ? (
          <div role="alert" className="animate-rise mt-7 rounded-panel border border-clay bg-clay-tint px-[18px] py-4 text-[15px] leading-[23px] text-ink-2">
            {outcome.message}
          </div>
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
