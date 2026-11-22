import Link from "next/link";
import type { ReactNode } from "react";

import { PillButton } from "@/components/ui/pill-button";
import { RetryButton } from "@/components/ui/retry-button";
import { business } from "@/lib/business";
import type { GateView } from "@/lib/eligibility";
import { formatLongDate } from "@/lib/order-status";

// The consultation gate on a treatment page (rule R1), in the board's states (Public-v2-Booking, "Treatment detail": open, locked, follow-up
// needed, not suitable, not logged in, could not check; the seventh, a treatment that is withdrawn, is the page's own not-found). The API
// decides which one a customer is in; nothing here is a rule. A guest is shown the log in state, because a treatment request needs a
// logged-in customer. The request button is on only when the API says the customer is eligible, and stays grey, saying so, otherwise.
type Tone = "ink" | "green" | "amber" | "clay";
type Icon = "tick" | "lock" | "bang" | "cross" | "person";
type Help = "consult" | "login" | "others" | "retry" | "none";

type Look = { tone: Tone; icon: Icon; title: string; body: string; help: Help; foot: string; showAsk?: boolean };

const TONE: Record<Tone, { header: string; border: string; icon: string; title: string }> = {
  ink: { header: "bg-paper-3", border: "border-line-1", icon: "bg-ink", title: "text-ink" },
  green: { header: "bg-green-tint", border: "border-green/20", icon: "bg-green", title: "text-green" },
  amber: { header: "bg-amber-tint", border: "border-amber/25", icon: "bg-amber", title: "text-amber" },
  clay: { header: "bg-clay-tint", border: "border-clay/20", icon: "bg-clay", title: "text-clay" },
};

const ICONS: Record<Icon, ReactNode> = {
  tick: <path d="M5 12.5 10 17.5 19 7" />,
  lock: (
    <>
      <path d="M6.5 10.5h11v9h-11z" />
      <path d="M9 10.5V8a3 3 0 0 1 6 0v2.5" />
    </>
  ),
  bang: (
    <>
      <path d="M12 7v6" />
      <path d="M12 16.5h.01" />
    </>
  ),
  cross: (
    <>
      <path d="M6 6 18 18" />
      <path d="M18 6 6 18" />
    </>
  ),
  person: (
    <>
      <path d="M12 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z" />
      <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
    </>
  ),
};

// What the box says for each reason the API gives. The board draws "locked", "follow-up needed" and "not suitable"; a customer whose last
// consultation was withdrawn by the owner has no board of their own and is told in the locked look, in words that say what happened.
const LOCKED: Record<"NO_CONSULTATION" | "FOLLOW_UP_NEEDED" | "REVOKED" | "NOT_SUITABLE", Look> = {
  NO_CONSULTATION: {
    tone: "ink",
    icon: "lock",
    title: "A consultation comes first",
    body: "We have no consultation on record for you. A consultation lets us tell you whether this treatment suits your skin.",
    help: "consult",
    foot: "The button above turns on once a consultation has been done and this treatment marked suitable.",
  },
  FOLLOW_UP_NEEDED: {
    tone: "amber",
    icon: "bang",
    title: "We need to see you again",
    body: "Your consultation ended with a follow-up. Book that, and if all is well this treatment opens up.",
    help: "consult",
    foot: "Nothing is wrong. It only means we wanted another look before going ahead.",
  },
  REVOKED: {
    tone: "ink",
    icon: "lock",
    title: "A new consultation comes first",
    body: "Your last consultation no longer counts. We need a new one before booking this treatment.",
    help: "consult",
    foot: "The button above turns on once a consultation has been done and this treatment marked suitable.",
  },
  NOT_SUITABLE: {
    tone: "clay",
    icon: "cross",
    title: "This one is not for your skin",
    body: "At your consultation we marked this treatment as not suitable for you. There are others that are, and we would rather say so than take the booking.",
    help: "others",
    showAsk: true,
    foot: "If something has changed since then, tell us and we will look again.",
  },
};

const GUEST: Look = {
  tone: "ink",
  icon: "person",
  title: "Log in to see where you stand",
  body: "Whether this treatment is open to you depends on your own consultation, so we cannot tell you anything until you are signed in.",
  help: "login",
  foot: "A consultation does not need an account. A treatment request does.",
};

const UNKNOWN: Look = {
  tone: "clay",
  icon: "bang",
  title: "We could not check your consultation",
  body: "The button stays off while we cannot read your record. Better that than letting you request something we may have to undo.",
  help: "retry",
  foot: "Nothing on your record has changed. This one is our end, not yours.",
};

function openLook(decidedAt: string | undefined): Look {
  return {
    tone: "green",
    icon: "tick",
    title: "Your consultation is done",
    body: decidedAt
      ? `We saw you on ${formatLongDate(decidedAt)} and marked this treatment suitable for your skin. You can request it whenever you like.`
      : "We marked this treatment suitable for your skin. You can request it whenever you like.",
    help: "none",
    foot: "Requesting it is not booking it. We still call you back to agree a time.",
  };
}

const SECONDARY =
  "press inline-flex h-12 flex-1 items-center justify-center gap-2.5 rounded-pill border bg-paper px-5 text-[16px] font-medium text-ink focus-visible:focus-ring pointer-coarse:min-h-11";

export function TreatmentGateBox({ gate, serviceId }: { gate: GateView; serviceId: number }) {
  const look =
    gate.kind === "open"
      ? openLook(gate.decidedAt)
      : gate.kind === "locked"
        ? LOCKED[gate.reason]
        : gate.kind === "guest"
          ? GUEST
          : UNKNOWN;
  const tone = TONE[look.tone];
  const next = encodeURIComponent(`/treatments/${serviceId}`);

  return (
    <div className={`overflow-hidden rounded-card border ${tone.border}`}>
      <div className={`px-[26px] pb-6 pt-[26px] ${tone.header}`}>
        <div className="flex items-start gap-3.5">
          <span className={`inline-flex size-9 flex-none items-center justify-center rounded-pill text-paper ${tone.icon}`}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {ICONS[look.icon]}
            </svg>
          </span>
          <div className="min-w-0">
            <h2 className={`text-[19px] font-semibold leading-[27px] ${tone.title}`}>{look.title}</h2>
            <p className="mt-2 text-[15px] leading-6 text-ink-2">{look.body}</p>
            {gate.kind === "open" && gate.decidedAt ? (
              <div className="mt-3 font-ref text-[13px] leading-5 text-ink-3">{`Consultation · ${formatLongDate(gate.decidedAt)}`}</div>
            ) : null}
          </div>
        </div>
      </div>

      <div className={`border-t bg-paper px-[26px] pb-[26px] pt-[22px] ${tone.border}`}>
        {gate.kind === "open" ? (
          <PillButton href={`/treatments/${serviceId}/request`} fullWidth>
            Request this treatment
          </PillButton>
        ) : (
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="inline-flex h-12 w-full cursor-not-allowed items-center justify-center rounded-pill bg-line-1 px-6 t-button text-ink-disabled min-[900px]:h-primary"
          >
            Request this treatment
          </button>
        )}

        {look.help === "none" ? null : (
          <div className="mt-3.5 flex flex-wrap gap-2.5">
            {look.help === "consult" ? (
              <Link href="/consultation" className={`${SECONDARY} border-ink`}>
                Request a consultation
              </Link>
            ) : null}
            {look.help === "login" ? (
              <>
                <Link href={`/account/login?next=${next}`} className={`${SECONDARY} border-ink`}>
                  Log in
                </Link>
                <Link href={`/account/register?next=${next}`} className={`${SECONDARY} border-line-1`}>
                  Create an account
                </Link>
              </>
            ) : null}
            {look.help === "retry" ? <RetryButton /> : null}
            {look.help === "others" ? (
              <Link href="/treatments" className={`${SECONDARY} border-ink`}>
                See the other treatments
              </Link>
            ) : null}
            {look.showAsk ? (
              <a href={business.whatsappUrl} className={`${SECONDARY} border-ink`}>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4.6 19.4 6 15.1A7.6 7.6 0 1 1 8.9 18Z" />
                </svg>
                Ask on WhatsApp
              </a>
            ) : null}
          </div>
        )}

        <p className="mt-4 t-small text-ink-3">{look.foot}</p>
      </div>
    </div>
  );
}
