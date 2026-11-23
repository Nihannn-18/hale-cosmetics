import Link from "next/link";

import { StatusChip } from "@/components/ui/status-chip";
import { colomboDate, formatSlotTime } from "@/lib/booking-time";
import { eventsByDay, gridHours, layoutDay, splitTitle, type CalendarEntry, type PlacedEvent } from "@/lib/calendar";

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayName(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return SHORT_DAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

const dayNumber = (date: string) => Number(date.slice(8, 10));

// "10.30–11.00", on Colombo's clock.
const timeSpan = (entry: CalendarEntry) => `${formatSlotTime(entry.start)}–${formatSlotTime(entry.end)}`;

// The board's week, and with one day the day view (Admin-v2-Calendar): a column for each day with its name and number, a time grid of rows
// 48 px an hour from 9.00, and an appointment as a block drawn at the minute it starts and as long as it lasts, with a green edge, the time in
// the mono face, the service and the customer. Appointments that overlap in time (two people or rooms at once) share the column. Below
// 900 px of the page there is no time grid (seven columns of half hours are unusable at 390): the same days are a list, a card for each
// day, which is what the board shows there. Only confirmed appointments are here (the API sends no others, rule R2). The rows grow to hold an
// appointment outside 9.00 to 18.00, so none is left off. The board's closed Sundays are not drawn: the shop's hours are not recorded.
export function CalendarWeek({ days, entries, today }: { days: string[]; entries: CalendarEntry[]; today: string }) {
  const grouped = eventsByDay(entries.filter((entry) => days.includes(colomboDate(entry.start))));
  const shown = days.flatMap((date) => grouped.get(date) ?? []);
  const hours = gridHours(shown);
  const columns = `58px repeat(${days.length}, minmax(0, 1fr))`;
  const single = days.length === 1;

  return (
    <div className="mt-4">
      <div data-time-grid="" className="overflow-hidden rounded-card border border-line-1 bg-paper @max-[900px]/page:hidden">
        <div className="grid border-b border-line-1" style={{ gridTemplateColumns: columns }}>
          <div />
          {days.map((date) => (
            <div
              key={date}
              aria-current={date === today ? "date" : undefined}
              className={`border-l border-line-soft px-2 py-2.5 text-center ${date === today ? "bg-paper-3" : ""}`}
            >
              <div className="text-[12px] font-semibold text-ink-3">{dayName(date)}</div>
              <div className={`mt-0.5 text-[18px] ${date === today ? "font-semibold" : ""}`}>{dayNumber(date)}</div>
            </div>
          ))}
        </div>
        <div className="grid" style={{ gridTemplateColumns: columns }}>
          <div aria-hidden="true">
            {hours.map((hour, index) => (
              <div key={hour} className="relative h-12 border-t border-line-soft first:border-t-0">
                <span className={`absolute right-2 font-ref text-[11px] text-ink-3 ${index === 0 ? "top-1" : "-top-2"}`}>{`${hour}.00`}</span>
              </div>
            ))}
          </div>
          {days.map((date) => (
            <Column key={date} date={date} hours={hours} entries={grouped.get(date) ?? []} />
          ))}
        </div>
      </div>

      <div data-agenda="" className="hidden @max-[900px]/page:block">
        {days.map((date) => (
          <Agenda key={date} date={date} entries={grouped.get(date) ?? []} today={date === today} />
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="mt-4 rounded-card border border-line-1 bg-paper px-8 py-14 text-center">
          <div className="text-[17px] font-semibold">{single ? "Nothing booked on this day" : "Nothing booked this week"}</div>
          <div className="mt-2 text-[14px] leading-[22px] text-ink-3">Requests that are still waiting do not appear here until you confirm a time for them.</div>
        </div>
      ) : null}
    </div>
  );
}

function Column({ date, hours, entries }: { date: string; hours: number[]; entries: CalendarEntry[] }) {
  return (
    <div data-day={date} className="relative border-l border-line-soft">
      {hours.map((hour) => (
        <div key={hour} className="h-12 border-t border-line-soft first:border-t-0">
          <div className="mt-6 border-t border-dashed border-line-soft" />
        </div>
      ))}
      {layoutDay(entries, hours[0]).map((placed) => (
        <Block key={placed.entry.id} placed={placed} />
      ))}
    </div>
  );
}

// A block under this many pixels (under 45 minutes) has no room for three lines, so it keeps the time and the service on one line, where the
// board's would show the time and the top of the service cut through.
const SHORT_BLOCK_PX = 40;

function Block({ placed }: { placed: PlacedEvent }) {
  const { entry, top, height, lane, lanes } = placed;
  const { who, what } = splitTitle(entry.title);
  const short = height < SHORT_BLOCK_PX;

  return (
    <Link
      href={`/admin/appointments/${entry.id}`}
      style={{ top, height, left: `calc(${(lane / lanes) * 100}% + 3px)`, width: `calc(${100 / lanes}% - 6px)` }}
      data-short={short ? "" : undefined}
      className={`press absolute overflow-hidden rounded-[6px] border-l-[3px] border-green bg-green-tint px-[7px] transition-[transform,box-shadow] duration-(--t-state) ease-hale hover:-translate-y-px hover:shadow-elev-2 focus-visible:focus-ring ${
        short ? "flex items-center gap-1.5 py-0" : "py-[5px]"
      }`}
    >
      {short ? (
        <>
          <span className="flex-none font-ref text-[10px] leading-[14px] text-green">{formatSlotTime(entry.start)}</span>
          <span className="truncate text-[12px] font-semibold leading-4">{what || who}</span>
        </>
      ) : (
        <>
          <div className="font-ref text-[10px] leading-[14px] text-green">{timeSpan(entry)}</div>
          <div className="truncate text-[12px] font-semibold leading-4">{what || who}</div>
          {what ? <div className="truncate text-[11px] leading-[15px] text-ink-2">{who}</div> : null}
        </>
      )}
    </Link>
  );
}

// One day as a card, for a narrow page: the day, then each appointment as a row (a green bar, the start in the mono face, the service and
// the customer, the status chip).
function Agenda({ date, entries, today }: { date: string; entries: CalendarEntry[]; today: boolean }) {
  return (
    <section className="mb-3 overflow-hidden rounded-card border border-line-1 bg-paper">
      <div className={`flex items-baseline justify-between border-b border-line-soft px-4 py-[11px] ${today ? "bg-paper-3" : ""}`}>
        <h2 className="text-[15px] font-semibold">{`${dayName(date)} ${dayNumber(date)}`}</h2>
        {entries.length === 0 ? <span className="text-[12px] text-ink-3">nothing booked</span> : null}
      </div>
      {entries.length > 0 ? (
        <ul className="py-1">
          {entries.map((entry) => {
            const { who, what } = splitTitle(entry.title);
            return (
              <li key={entry.id}>
                <Link href={`/admin/appointments/${entry.id}`} className="flex items-center gap-3 px-4 py-2.5 focus-visible:focus-ring pointer-coarse:min-h-11">
                  <span aria-hidden="true" className="w-1 flex-none self-stretch rounded-pill bg-green" />
                  <span className="w-[46px] flex-none font-ref text-[12px] text-ink-2">{formatSlotTime(entry.start)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-medium">{what || who}</span>
                    {what ? <span className="block text-[12px] text-ink-3">{who}</span> : null}
                  </span>
                  <StatusChip kind="appointment" status={entry.status} size="sm" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

