import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { LoadError } from "@/components/load-error";
import { TreatmentDetail } from "@/components/treatment-detail";
import { parseServiceId } from "@/lib/catalogue";
import { loadGate } from "@/lib/eligibility";
import { loadService } from "@/lib/shop";

// The page and its metadata both need the service. cache() makes them share one request.
const serviceFor = cache(loadService);

const BACK_LINK =
  "inline-flex items-center pointer-coarse:min-h-11 text-label uppercase text-espresso-900/68 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900";

export async function generateMetadata({ params }: PageProps<"/treatments/[id]">): Promise<Metadata> {
  const id = parseServiceId((await params).id);
  if (id === null) return {};

  const result = await serviceFor(id);
  if (result.status !== "ready") return {};

  return { title: result.service.name, description: result.service.description ?? undefined };
}

// A treatment's page, with the consultation gate (rule R1). Who is looking decides which state is drawn, but the rule is the
// API's: the page only shows what it says, and the request itself is refused by the API if the gate is closed. The
// consultation has no page of its own: its request form is the page.
export default async function TreatmentPage({ params }: PageProps<"/treatments/[id]">) {
  const id = parseServiceId((await params).id);
  if (id === null) notFound();

  const result = await serviceFor(id);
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

  if (result.service.kind === "CONSULTATION") redirect("/consultation");

  return <TreatmentDetail service={result.service} gate={await loadGate()} />;
}
