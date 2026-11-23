import Link from "next/link";

import { colomboDate, describeDay, formatSlotTime } from "@/lib/booking-time";
import { calendarHref, eventsByDay, splitTitle, type CalendarEntry } from "@/lib/calendar";

const HEADINGS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SHOWN_PER_DAY = 2;
const DOTS_PER_DAY = 4;

// The month view (Admin-v2-Calendar): a grid of whole weeks, each day a cell with its number (a link to that day's view), its first two
// appointments as green chips (the time and the service) and "+N more" for the rest. Today has the light ground and a bold number, and days
// of the month before or after are quieter. Below 900 px of the page a chip is a 7 px dot (the board's): the dots are only for the eye,
// and the day's number, which names the day and how many appointments it holds, opens the day. Only confirmed appointments are here (the
// API sends no others, rule R2). The board's closed Sundays are not drawn: the shop's hours are not recorded.
export function CalendarMonth({ days, month, entries, today }: { days: string[]; month: string; entries: CalendarEntry[]; today: string }) {
  const grouped = eventsByDay(entries.filter((entry) => days.includes(colomboDate(entry.start))));

  return (
    <div className="mt-4 overflow-hidden rounded-card border border-line-1 bg-paper">
      <div className="grid grid-cols-7 border-b border-line-1">
        {HEADINGS.map((name) => (
          <div key={name} className="border-l border-line-soft px-2 py-[9px] text-center text-[12px] font-semibold text-ink-3 first:border-l-0">
            {name}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((date) => {
          const inMonth = date.slice(0, 7) === month;
          const events = grouped.get(date) ?? [];
          const isToday = date === today;
          const count = events.length === 0 ? "nothing booked" : events.length === 1 ? "1 appointment" : `${events.length} appointments`;

          return (
            <div
              key={date}
              data-day={date}
              aria-current={isToday ? "date" : undefined}
              className={`flex min-h-[108px] flex-col gap-1 border-b border-r border-line-soft px-2 py-[7px] @max-[900px]/page:min-h-[72px] @max-[900px]/page:px-[5px] @max-[900px]/page:py-[5px] ${
                isToday ? "bg-paper-3" : inMonth ? "" : "bg-paper-2"
              }`}
            >
              <Link
                href={calendarHref({ view: "day", date })}
                aria-label={`${describeDay(date)}, ${count}`}
                className={`inline-flex min-h-6 min-w-6 items-center self-start text-[13px] focus-visible:focus-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11 ${
                  isToday ? "font-bold" : "font-medium"
                } ${inMonth ? "text-ink" : "text-ink-3"}`}
              >
                {Number(date.slice(8, 10))}
              </Link>

              <div className="flex flex-col gap-[3px] @max-[900px]/page:hidden">
                {events.slice(0, SHOWN_PER_DAY).map((entry) => {
                  const { who, what } = splitTitle(entry.title);
                  return (
                    <Link
                      key={entry.id}
                      href={`/admin/appointments/${entry.id}`}
                      className="block truncate rounded-[5px] bg-green-tint px-1.5 py-[3px] text-[11px] font-semibold leading-[15px] text-green focus-visible:focus-ring"
                    >
                      {`${formatSlotTime(entry.start)} ${what || who}`}
                    </Link>
                  );
                })}
                {events.length > SHOWN_PER_DAY ? (
                  <Link href={calendarHref({ view: "day", date })} className="text-[11px] text-ink-3 hover:text-ink focus-visible:focus-ring">
                    {`+${events.length - SHOWN_PER_DAY} more`}
                  </Link>
                ) : null}
              </div>

              <div aria-hidden="true" data-dots="" className="hidden flex-wrap gap-[3px] @max-[900px]/page:flex">
                {events.slice(0, DOTS_PER_DAY).map((entry) => (
                  <span key={entry.id} className="size-[7px] rounded-pill bg-green" />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
