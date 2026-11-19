import Link from "next/link";

import { formatSlotTime } from "@/lib/booking-time";
import { colomboDate } from "@/lib/booking-time";
import { hoursToShow, placeEvents, splitTitle, type CalendarEntry } from "@/lib/calendar";

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayName(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return SHORT_DAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

// The Calendar design's week, and with one day the day view: a column for each day with its name and number, a row for each
// hour from 9.00, and an appointment as a green block in the cell of the hour it starts, showing who and what (and when, because
// sessions are not all on the hour). Only confirmed appointments are here (the API sends no others, rule R2). The rows grow to
// hold an appointment that starts outside 9.00 to 17.00, so none is left off.
export function CalendarWeek({ days, entries, today }: { days: string[]; entries: CalendarEntry[]; today: string }) {
  const shown = entries.filter((entry) => days.includes(colomboDate(entry.start)));
  const hours = hoursToShow(shown);
  const placed = placeEvents(shown);
  const columns = `62px repeat(${days.length}, minmax(0, 1fr))`;

  return (
    <div>
      <div tabIndex={0} role="region" aria-label="Calendar (scrolls sideways on a narrow screen)" className="overflow-x-auto rounded-md border border-hairline">
        <div className={days.length > 1 ? "min-w-[720px]" : "min-w-[360px]"} style={{ display: "grid", gridTemplateColumns: columns }}>
          <div className="border-b border-hairline bg-sand-50" />
          {days.map((date) => (
            <div
              key={date}
              aria-current={date === today ? "date" : undefined}
              className="border-b border-l border-hairline bg-sand-50 px-3 py-[10px]"
            >
              <div className="text-[10px] uppercase tracking-[0.14em] text-espresso-900/68">{dayName(date)}</div>
              <div className={`mt-[3px] text-[17px] ${date === today ? "text-champagne-900" : ""}`}>{Number(date.slice(8, 10))}</div>
            </div>
          ))}
          {hours.map((hour) => (
            <Row key={hour} hour={hour} days={days} cells={(date) => placed.get(date)?.get(hour) ?? []} />
          ))}
        </div>
      </div>
      {shown.length === 0 ? <p className="mt-4 text-[13px] text-espresso-900/68">No confirmed appointments in these days.</p> : null}
    </div>
  );
}

function Row({ hour, days, cells }: { hour: number; days: string[]; cells: (date: string) => CalendarEntry[] }) {
  return (
    <>
      <div className="border-b border-espresso-900/7 px-[10px] py-2 text-right text-[11px] text-espresso-900/68">{`${hour}.00`}</div>
      {days.map((date) => (
        <div key={date} data-day={date} data-hour={hour} className="flex min-h-[54px] flex-col gap-1 border-b border-l border-espresso-900/7 p-1">
          {cells(date).map((entry) => {
            const { who, what } = splitTitle(entry.title);
            return (
              <Link
                key={entry.id}
                href={`/admin/appointments/${entry.id}`}
                className="block rounded-sm border border-forest-500/40 bg-forest-500/8 px-2 py-[6px] transition-colors duration-(--motion-micro) ease-hale hover:border-forest-500"
              >
                <div className="text-[11px] leading-[1.35] text-forest-700">{who}</div>
                {what ? <div className="mt-[2px] text-[10px] text-espresso-900/68">{what}</div> : null}
                <div className="mt-[2px] text-[10px] text-espresso-900/68">{`${formatSlotTime(entry.start)} to ${formatSlotTime(entry.end)}`}</div>
              </Link>
            );
          })}
        </div>
      ))}
    </>
  );
}
