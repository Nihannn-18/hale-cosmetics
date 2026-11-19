import Link from "next/link";

import { TreatmentGateBox } from "@/components/treatment-gate-box";
import type { Service } from "@/lib/catalogue";
import type { GateView } from "@/lib/eligibility";
import { formatPrice } from "@/lib/money";
import { formatDuration } from "@/lib/services";

function Block({ title, children }: { title: string; children: string }) {
  return (
    <div className="border-t border-hairline pt-4">
      <div className="text-[11px] uppercase tracking-[0.18em] text-espresso-900/68">{title}</div>
      <p className="mt-[10px] max-w-[50ch] text-[15px] leading-[1.8] text-espresso-900/74">{children}</p>
    </div>
  );
}

// The Treatment detail design: a way back, a picture, the name, the price and how long it takes, a few blocks of words and the
// consultation gate. The words are the owner's description and the one line the design gives for what happens next; the
// design's "Who it suits" is a placeholder and is not shown until the owner writes it. The picture is the sand panel the
// owner's own imagery replaces (the design's caption on it is left out).
export function TreatmentDetail({ service, gate }: { service: Service; gate: GateView }) {
  return (
    <div>
      <Link
        href="/treatments"
        className="inline-flex items-center pointer-coarse:min-h-11 text-[11px] uppercase tracking-[0.18em] text-espresso-900/68 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900"
      >
        ← All treatments
      </Link>
      <div className="mt-[26px] grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] items-start gap-[clamp(28px,4vw,72px)]">
        <div aria-hidden="true" className="sand-panel aspect-[4/5] min-w-0 rounded-md" />
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-[0.22em] text-espresso-900/68">Treatment</div>
          <h1 className="mt-[14px] font-display text-[length:clamp(32px,4vw,50px)] font-light">{service.name}</h1>
          <div className="mt-4 flex items-baseline gap-5">
            <div className="text-[22px]">{formatPrice(service.price)}</div>
            <div className="text-[13px] text-espresso-900/68">{formatDuration(service.durationMinutes)}</div>
          </div>
          <div className="mt-[26px] grid gap-[22px]">
            {service.description ? <Block title="What it is">{service.description}</Block> : null}
            <Block title="What happens next">You request a time. We check the diary and confirm by phone.</Block>
          </div>
          <TreatmentGateBox gate={gate} serviceId={service.id} />
        </div>
      </div>
    </div>
  );
}
