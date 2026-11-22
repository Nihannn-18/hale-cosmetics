import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { ConsultationForm } from "@/components/consultation-form";
import { RetryButton } from "@/components/ui/retry-button";
import { ErrorState } from "@/components/ui/states";
import { parseServiceId } from "@/lib/catalogue";
import { currentSession } from "@/lib/current-session";
import { gateFor, loadMyEligibility } from "@/lib/eligibility";
import { formatPrice } from "@/lib/money";
import { formatDate } from "@/lib/order-status";
import { formatDuration } from "@/lib/services";
import { loadService } from "@/lib/shop";

export const metadata: Metadata = { title: "Request a treatment" };

const BACK_LINK = "link-draw inline-flex items-center gap-2 text-[15px] text-ink-2 focus-visible:focus-ring pointer-coarse:min-h-11";

function Back({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className={BACK_LINK}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 6 8 12l6 6" />
      </svg>
      {children}
    </Link>
  );
}

// The treatment request page: only for a logged-in customer whose consultation was suitable (rule R1). A guest is sent to log
// in and brought back, the owner to the dashboard, and a customer whose gate is closed back to the treatment's page, which says
// why. The API enforces the rule when the request is sent; this only keeps people from a form that would be refused.
export default async function TreatmentRequestPage({ params }: PageProps<"/treatments/[id]/request">) {
  const id = parseServiceId((await params).id);
  if (id === null) notFound();

  const session = await currentSession();
  if (!session) redirect(`/account/login?next=${encodeURIComponent(`/treatments/${id}/request`)}`);
  if (session.role === "OWNER") redirect("/admin");

  const result = await loadService(id);
  if (result.status === "missing") notFound();
  if (result.status === "error") {
    return (
      <div className="font-ui">
        <Back href="/treatments">Treatments</Back>
        <div className="mt-6">
          <ErrorState page title="We could not load this treatment" retry={<RetryButton />}>
            Nothing was lost.
          </ErrorState>
        </div>
      </div>
    );
  }
  const { service } = result;
  if (service.kind === "CONSULTATION") redirect("/consultation");

  const eligibility = await loadMyEligibility();
  if (eligibility.status === "error") {
    return (
      <div className="font-ui">
        <Back href={`/treatments/${id}`}>{service.name}</Back>
        <div className="mt-6">
          <ErrorState page title="We could not check your consultation" retry={<RetryButton />}>
            Nothing on your record has changed. This one is our end, not yours.
          </ErrorState>
        </div>
      </div>
    );
  }
  const gate = gateFor({ loggedIn: true, result: eligibility });
  if (gate.kind !== "open") redirect(`/treatments/${id}`);

  return (
    <div className="font-ui">
      <Back href={`/treatments/${id}`}>{service.name}</Back>
      <h1 className="t-h1 mt-[22px]">Request this treatment</h1>
      <p className="mt-4 max-w-[560px] text-[17px] font-light leading-[27px] text-ink-2">
        Tell us when suits you. We call you back to confirm, and the appointment is yours only once we have.
      </p>

      <div className="mt-10 grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-14 @max-[900px]/page:grid-cols-[minmax(0,1fr)] @max-[900px]/page:gap-8">
        <div className="min-w-0">
          <div className="mb-8 flex items-start gap-3 rounded-card bg-green-tint px-[18px] py-4">
            <svg className="mt-0.5 flex-none text-green" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12.5 10 17.5 19 7" />
            </svg>
            <div className="text-[15px] leading-[23px] text-green">
              <strong className="font-semibold">Your consultation is on record.</strong>{" "}
              <span className="text-ink-2">
                {gate.decidedAt ? `Seen ${formatDate(gate.decidedAt)}, marked suitable for this treatment. ` : "Marked suitable for this treatment. "}
                That is what lets you be on this page.
              </span>
            </div>
          </div>
          <ConsultationForm
            account={{ fullName: session.fullName ?? session.email, email: session.email }}
            treatmentId={service.id}
          />
        </div>

        <aside className="sticky top-[104px] @max-[900px]/page:static">
          <div className="rounded-card border border-line-1 p-[26px]">
            <div className="text-[13px] font-semibold text-ink-3">What you are requesting</div>
            <div className="mt-3 text-[24px] font-medium leading-8">{service.name}</div>
            <div className="mt-1.5 font-ref text-[14px] text-ink-3">{`${formatDuration(service.durationMinutes)} · ${formatPrice(service.price)}`}</div>
            <div className="mt-5 h-px bg-line-1" />
            <p className="mt-5 text-[15px] leading-6 text-ink-2">The price is the one shown on the treatment page.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
