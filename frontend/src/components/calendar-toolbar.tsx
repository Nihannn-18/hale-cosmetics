import Link from "next/link";

import { FilterPill } from "@/components/ui/filter-pill";
import { CALENDAR_VIEWS, calendarHref, rangeHeading, stepDate, type CalendarView } from "@/lib/calendar";

const ROUND =
  "press inline-flex size-9 items-center justify-center rounded-pill border border-line-1 bg-paper text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring pointer-coarse:size-11";

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={direction === "left" ? "M14 6 8 12l6 6" : "m10 6 6 6-6 6"} />
    </svg>
  );
}

// The calendar's top line (Admin-v2-Calendar): Previous and Next as round 36 px buttons, Today, the range shown at 17 px, and at the right the
// three view pills (the one filter pill; the chosen one ink). All of them are links, so each place in the diary has an address. Today's
// date is kept out of the address, so the plain address is always "this week".
export function CalendarToolbar({ view, date, today }: { view: CalendarView; date: string; today: string }) {
  const here = (target: string) => (target === today ? undefined : target);
  const previous = stepDate(view, date, -1);
  const next = stepDate(view, date, 1);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <nav aria-label="Move the calendar" className="flex items-center gap-2.5">
          <div className="flex gap-1">
            <Link href={calendarHref({ view, date: here(previous) })} aria-label={`Previous ${view}`} className={ROUND}>
              <Chevron direction="left" />
            </Link>
            <Link href={calendarHref({ view, date: here(next) })} aria-label={`Next ${view}`} className={ROUND}>
              <Chevron direction="right" />
            </Link>
          </div>
          <Link
            href={calendarHref({ view })}
            className="press inline-flex h-9 items-center rounded-pill border border-line-1 bg-paper px-3.5 text-[13px] font-medium text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring pointer-coarse:min-h-11"
          >
            Today
          </Link>
        </nav>
        <div className="text-[17px] font-semibold tracking-[-0.01em]">{rangeHeading(view, date)}</div>
      </div>
      <nav aria-label="Calendar view" className="flex flex-wrap gap-2">
        {CALENDAR_VIEWS.map((item) => (
          <FilterPill key={item.view} href={calendarHref({ view: item.view, date: here(date) })} selected={item.view === view}>
            {item.label}
          </FilterPill>
        ))}
      </nav>
    </div>
  );
}

// The key under the toolbar. The calendar holds confirmed appointments only (a request is not a booking until the owner confirms it, rule
// R2, and a completed one leaves it), so Confirmed is the one colour on it. The board's "Requested, with a time you set" and "Closed" are not
// drawn: a request has no time on the calendar, and the shop's hours are not recorded anywhere.
export function CalendarLegend() {
  return (
    <div className="mt-3.5 flex flex-wrap gap-4 text-[12px] text-ink-3">
      <span className="inline-flex items-center gap-[7px]">
        <span aria-hidden="true" className="size-3 rounded-[3px] border-l-[3px] border-green bg-green-tint" />
        Confirmed
      </span>
    </div>
  );
}
