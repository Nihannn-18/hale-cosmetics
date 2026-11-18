import Link from "next/link";

import { CALENDAR_VIEWS, calendarHref, rangeHeading, stepDate, type CalendarView } from "@/lib/calendar";

const PILL = "inline-flex min-h-[34px] items-center rounded-[3px] border px-[14px] text-[12px] transition-colors duration-(--motion-micro) ease-hale";
const QUIET = `${PILL} border-espresso-900/20 hover:border-espresso-900/50`;

// The calendar's top line: the design's three view pills (the chosen one dark) and, on the right, the range shown and that only
// confirmed appointments are (a request is not a booking until the owner confirms it, rule R2). Previous, Today and Next are
// not drawn in the design; they are the least that makes a diary usable. Today's date is kept out of the address, so the plain
// address is always "this week".
export function CalendarToolbar({ view, date, today }: { view: CalendarView; date: string; today: string }) {
  const here = (target: string) => (target === today ? undefined : target);
  const previous = stepDate(view, date, -1);
  const next = stepDate(view, date, 1);

  return (
    <div className="flex flex-wrap items-center gap-[10px]">
      <nav aria-label="Calendar view" className="flex flex-wrap gap-[10px]">
        {CALENDAR_VIEWS.map((item) => (
          <Link
            key={item.view}
            href={calendarHref({ view: item.view, date: here(date) })}
            aria-current={item.view === view ? "page" : undefined}
            className={`${PILL} ${item.view === view ? "border-espresso-900 bg-espresso-900 text-ivory" : "border-espresso-900/20 hover:border-espresso-900/50"}`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <nav aria-label="Move the calendar" className="flex gap-2">
        <Link href={calendarHref({ view, date: here(previous) })} aria-label={`Previous ${view}`} className={QUIET}>
          Previous
        </Link>
        <Link href={calendarHref({ view })} className={QUIET}>
          Today
        </Link>
        <Link href={calendarHref({ view, date: here(next) })} aria-label={`Next ${view}`} className={QUIET}>
          Next
        </Link>
      </nav>
      <div className="text-[13px] text-espresso-900/60 min-[900px]:ml-auto">{`${rangeHeading(view, date)} · confirmed only`}</div>
    </div>
  );
}
