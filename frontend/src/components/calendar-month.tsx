import Link from "next/link";

import { colomboDate, formatSlotTime } from "@/lib/booking-time";
import { calendarHref, placeEvents, splitTitle, type CalendarEntry } from "@/lib/calendar";

const HEADINGS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SHOWN_PER_DAY = 3;

// The month view: the design draws only the week, so this is the same green blocks in a grid of whole weeks, each day's number
// opening that day's view and a day with more than three appointments saying how many more. Days that belong to the month
// before or after are faded. Only confirmed appointments are here (the API sends no others, rule R2).
export function CalendarMonth({ days, month, entries, today }: { days: string[]; month: string; entries: CalendarEntry[]; today: string }) {
  const shown = entries.filter((entry) => days.includes(colomboDate(entry.start)));
  const placed = placeEvents(shown);

  return (
    <div>
      <div tabIndex={0} role="region" aria-label="Month calendar (scrolls sideways on a narrow screen)" className="overflow-x-auto rounded-md border border-hairline">
        <div className="grid min-w-[720px] grid-cols-7">
          {HEADINGS.map((name) => (
            <div key={name} className="border-b border-l border-hairline bg-sand-50 px-3 py-[10px] text-[10px] uppercase tracking-[0.14em] text-espresso-900/68 first:border-l-0">
              {name}
            </div>
          ))}
          {days.map((date) => {
            const inMonth = date.slice(0, 7) === month;
            const events = [...(placed.get(date)?.values() ?? [])].flat();
            return (
              <div
                key={date}
                data-day={date}
                aria-current={date === today ? "date" : undefined}
                className={`min-h-[96px] border-b border-l border-espresso-900/7 p-[6px] first:border-l-0 ${date === today ? "bg-champagne-500/5" : ""}`}
              >
                <Link
                  href={calendarHref({ view: "day", date })}
                  className={`inline-flex min-h-6 min-w-6 items-center justify-center text-[13px] ${inMonth ? "" : "text-espresso-900/35"}`}
                >
                  {Number(date.slice(8, 10))}
                </Link>
                <div className="mt-1 flex flex-col gap-[3px]">
                  {events.slice(0, SHOWN_PER_DAY).map((entry) => (
                    <Link
                      key={entry.id}
                      href={`/admin/appointments/${entry.id}`}
                      className="block truncate rounded-sm border border-forest-500/40 bg-forest-500/8 px-[6px] py-[2px] text-[11px] leading-[1.4] text-forest-700 transition-colors duration-(--motion-micro) ease-hale hover:border-forest-500"
                    >
                      {`${formatSlotTime(entry.start)} ${splitTitle(entry.title).who}`}
                    </Link>
                  ))}
                  {events.length > SHOWN_PER_DAY ? (
                    <Link href={calendarHref({ view: "day", date })} className="px-[6px] text-[11px] text-espresso-900/68 hover:text-champagne-900">
                      {`+${events.length - SHOWN_PER_DAY} more`}
                    </Link>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {shown.length === 0 ? <p className="mt-4 text-[13px] text-espresso-900/68">No confirmed appointments in these days.</p> : null}
    </div>
  );
}
