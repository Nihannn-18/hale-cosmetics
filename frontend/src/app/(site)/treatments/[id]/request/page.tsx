import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { ConsultationForm } from "@/components/consultation-form";
import { LoadError } from "@/components/load-error";
import { parseServiceId } from "@/lib/catalogue";
import { currentSession } from "@/lib/current-session";
import { gateFor, loadMyEligibility } from "@/lib/eligibility";
import { loadService } from "@/lib/shop";

export const metadata: Metadata = { title: "Request a treatment" };

const BACK_LINK =
  "inline-flex items-center pointer-coarse:min-h-11 text-label uppercase text-espresso-900/68 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900";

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
      <div>
        <Link href="/treatments" className={BACK_LINK}>
          ← All treatments
        </Link>
        <LoadError title="We could not load this treatment.">Check your connection and try again.</LoadError>
      </div>
    );
  }
  const { service } = result;
  if (service.kind === "CONSULTATION") redirect("/consultation");

  const eligibility = await loadMyEligibility();
  if (eligibility.status === "error") {
    return (
      <div>
        <Link href={`/treatments/${id}`} className={BACK_LINK}>
          ← {service.name}
        </Link>
        <LoadError title="We could not check your consultation.">Check your connection and try again.</LoadError>
      </div>
    );
  }
  if (gateFor({ loggedIn: true, result: eligibility }).kind !== "open") redirect(`/treatments/${id}`);

  return (
    <div className="max-w-[860px]">
      <Link href={`/treatments/${id}`} className={BACK_LINK}>
        ← {service.name}
      </Link>
      <h1 className="mt-[26px] font-display text-[length:clamp(32px,4vw,50px)] font-light">Request {service.name}</h1>
      <p className="mt-[14px] max-w-[50ch] text-[16px] font-light leading-[1.8] text-espresso-900/74">
        Choose a date and time and we will confirm it. A requested time is not a booking until we confirm it.
      </p>
      <ConsultationForm
        account={{ fullName: session.fullName ?? session.email, email: session.email }}
        treatmentId={service.id}
      />
    </div>
  );
}
