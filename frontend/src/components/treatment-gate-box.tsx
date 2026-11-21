import Link from "next/link";

import { primaryButton, textLink } from "@/components/button-styles";
import { business } from "@/lib/business";
import type { EligibilityReason, GateView } from "@/lib/eligibility";
import { formatDate } from "@/lib/order-status";

const LOCKED_BOX = "mt-[30px] rounded-md border border-champagne-100 bg-sand-75 p-6";
const TITLE = "font-display text-[22px]";
const TEXT = "mt-[10px] max-w-[46ch] text-[14px] leading-[1.8] text-espresso-900/74";

// What a locked box says for each reason the API gives. The design draws one locked state ("A consultation comes first"); a
// customer whose last consultation needs following up, or was withdrawn, is told the same thing in its own words, and one
// it was found not suitable for is not offered another consultation but a way to talk it through.
const LOCKED: Record<EligibilityReason, { title: string; text: string }> = {
  NO_CONSULTATION: {
    title: "A consultation comes first",
    text: "We need to see your skin before booking this treatment.",
  },
  FOLLOW_UP_NEEDED: {
    title: "Another consultation comes first",
    text: "After your last consultation we need to see you again before booking this treatment.",
  },
  REVOKED: {
    title: "A new consultation comes first",
    text: "Your last consultation no longer counts. We need a new one before booking this treatment.",
  },
  NOT_SUITABLE: {
    title: "This treatment is not available to you",
    text: "After your consultation this treatment was not found suitable. Please contact us to talk it through.",
  },
};

// The consultation gate on a treatment page (rule R1), in the design's two states: locked (gold) and open (green). The API
// decides which one a customer is in; nothing here is a rule. A guest is shown the locked state, because a treatment request
// needs a logged-in customer, and can log in if they have already had their consultation.
export function TreatmentGateBox({ gate, serviceId }: { gate: GateView; serviceId: number }) {
  if (gate.kind === "open") {
    return (
      <div className="mt-[30px] rounded-md border border-forest-500/40 bg-forest-500/7 p-6">
        <div className={`${TITLE} text-forest-700`}>You are eligible for this treatment</div>
        <p className={TEXT}>
          {gate.decidedAt
            ? `Consultation completed ${formatDate(gate.decidedAt)} — outcome: suitable. Choose a date and time and we will confirm it.`
            : "Your consultation found this treatment suitable. Choose a date and time and we will confirm it."}
        </p>
        <Link href={`/treatments/${serviceId}/request`} className={`${primaryButton} mt-[18px]`}>
          Request this treatment
        </Link>
      </div>
    );
  }

  if (gate.kind === "unknown") {
    return (
      <div role="status" className={LOCKED_BOX}>
        <div className={TITLE}>We could not check your consultation</div>
        <p className={TEXT}>Check your connection and try again.</p>
      </div>
    );
  }

  const locked = gate.kind === "guest" ? LOCKED.NO_CONSULTATION : LOCKED[gate.reason];
  const notSuitable = gate.kind === "locked" && gate.reason === "NOT_SUITABLE";

  return (
    <div className={LOCKED_BOX}>
      <div className={TITLE}>{locked.title}</div>
      <p className={TEXT}>{locked.text}</p>
      {notSuitable ? (
        <a href={`tel:${business.phone}`} className={`${textLink} mt-[14px]`}>
          {`Call us on ${business.phone}`}
        </a>
      ) : (
        <Link href="/consultation" className={`${primaryButton} mt-[18px]`}>
          Request a consultation
        </Link>
      )}
      {gate.kind === "guest" ? (
        <p className="mt-4 text-[13px] text-espresso-900/68">
          Already had your consultation?{" "}
          <Link
            href={`/account/login?next=${encodeURIComponent(`/treatments/${serviceId}`)}`}
            className="underline underline-offset-4 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900"
          >
            Log in
          </Link>
        </p>
      ) : null}
    </div>
  );
}
