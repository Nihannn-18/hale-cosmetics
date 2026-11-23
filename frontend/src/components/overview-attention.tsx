import Link from "next/link";

import { Chip } from "@/components/ui/status-chip";
import { attentionSections, attentionSentence, attentionTotal, greeting, longDay, type Attention, type AttentionRow, type AttentionSection, type Urgency } from "@/lib/overview-data";

// "Needs you now" (decided with the developer on 2026-11-23): the first thing the owner sees is a greeting and what is waiting for her, then
// each kind of thing in a card of its own, the one that has waited longest first, each row with a button that takes her to it. A kind with
// nothing in it is not drawn; if nothing waits at all, the page says so calmly. Waiting is shown in words ("sent 5 days ago") and in the
// chip's tone, so colour is never the only signal.

const DOT: Record<AttentionSection["tone"], string> = { amber: "bg-amber", clay: "bg-clay", fern: "bg-fern" };

const AGE: Record<Urgency, "neutral" | "waiting" | "stopped"> = { calm: "neutral", watch: "waiting", urgent: "stopped" };

const ACTION =
  "press inline-flex h-9 flex-none items-center rounded-pill border border-line-2 bg-paper px-4 text-[14px] font-medium text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring pointer-coarse:min-h-11";

// The greeting and the sentence under it, over a pale fern wash. `minutes` is how far through the Colombo day it is, and `date` is the Colombo date.
export function OverviewHero({ attention, date, minutes }: { attention: Attention | null; date: string; minutes: number }) {
  const total = attention ? attentionTotal(attention) : null;
  return (
    <section aria-labelledby="overview-hero" className="flex items-center justify-between gap-5 rounded-card bg-fern-tint px-6 py-[22px] @max-[560px]/page:px-[18px]">
      <div className="min-w-0">
        <h2 id="overview-hero" className="text-[28px] font-light leading-9 tracking-[-0.02em] text-ink @max-[560px]/page:text-[24px]">
          {greeting(minutes)}
        </h2>
        <p className="mt-1 text-[15px] text-fern">{longDay(date)}</p>
        <p className="mt-2 text-[16px] font-medium text-ink">{total === null ? "We could not load what is waiting for you." : attentionSentence(total)}</p>
      </div>
      {total !== null && total > 0 ? (
        <div aria-hidden="true" className="flex size-[72px] flex-none flex-col items-center justify-center rounded-pill bg-fern text-paper @max-[560px]/page:size-14">
          <span className="text-[28px] font-light leading-8 @max-[560px]/page:text-[22px]">{total}</span>
        </div>
      ) : total === 0 ? (
        <span aria-hidden="true" className="inline-flex size-[72px] flex-none items-center justify-center rounded-pill bg-fern text-paper @max-[560px]/page:size-14">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5 10 17.5 19 7" />
          </svg>
        </span>
      ) : null}
    </section>
  );
}

function Row({ row }: { row: AttentionRow }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-[18px] py-3.5">
      <div className="min-w-0 flex-1 basis-[220px]">
        <div className="truncate text-[15px] font-medium">{row.title}</div>
        <div className="mt-0.5 text-[13px] leading-[19px] text-ink-3">{row.subtitle}</div>
      </div>
      {row.age ? (
        <Chip tone={AGE[row.age.urgency]} size="sm">
          {row.age.words}
        </Chip>
      ) : null}
      <Link href={row.action.href} className={ACTION}>
        {row.action.label}
      </Link>
    </li>
  );
}

// The cards of what is waiting, two across on a wide page and one on a narrow one. `attention` is null when it could not be loaded.
export function AttentionCards({ attention, date }: { attention: Attention | null; date: string }) {
  if (attention === null) {
    return <p className="rounded-card border border-line-1 bg-paper px-[18px] py-7 text-center text-[14px] text-ink-3">We could not load what is waiting for you.</p>;
  }
  const sections = attentionSections(attention, date);
  if (sections.length === 0) return null;

  return (
    <div className="grid grid-cols-2 items-start gap-5 @max-[1100px]/page:grid-cols-1">
      {sections.map((section) => (
        <section key={section.key} aria-labelledby={`attention-${section.key}`} className="overflow-hidden rounded-card border border-line-1 bg-paper">
          <div className="border-b border-line-1 px-[18px] py-4">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className={`size-2.5 flex-none rounded-pill ${DOT[section.tone]}`} />
              <h3 id={`attention-${section.key}`} className="flex-1 text-[16px] font-semibold">
                {section.title}
              </h3>
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-pill bg-paper-3 px-2 text-[13px] font-semibold tabular-nums text-ink-2">{section.count}</span>
            </div>
            <p className="mt-1.5 pl-5 text-[13px] leading-[19px] text-ink-3">{section.why}</p>
          </div>
          <ul className="divide-y divide-line-soft">
            {section.rows.map((row) => (
              <Row key={row.key} row={row} />
            ))}
          </ul>
          {section.more.count > 0 ? (
            <Link
              href={section.more.href}
              className="flex items-center justify-between border-t border-line-1 px-[18px] py-3 text-[14px] font-medium text-fern transition-colors duration-(--t-state) ease-linear hover:bg-paper-2 focus-visible:focus-ring pointer-coarse:min-h-11"
            >
              <span>
                {section.more.count} more
              </span>
              <span>See all</span>
            </Link>
          ) : null}
        </section>
      ))}
    </div>
  );
}
