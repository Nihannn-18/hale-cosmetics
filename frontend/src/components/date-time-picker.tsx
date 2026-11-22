import { TIME_SLOTS, calendarDays, describeDay, isSlotOpen, monthCaption, type ColomboNow } from "@/lib/booking-time";
import { Skeleton } from "@/components/ui/states";
import { countWord } from "@/lib/services";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const MONTH_ABBREVIATIONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const HEADING = "text-[20px] font-semibold leading-7";

type Props = {
  // Today in Colombo. null until the page knows it (the server and hydration), so the grid is never drawn for the wrong day.
  now: ColomboNow | null;
  // "2026-11-26" and one of TIME_SLOTS, or "" for nothing chosen yet.
  date: string;
  slot: string;
  onDate: (date: string) => void;
  onSlot: (slot: string) => void;
  dateError?: string;
  slotError?: string;
};

function Problem({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" className="animate-rise mt-2.5 t-small text-clay">
      {message}
    </p>
  );
}

// "Pick a day" and "Pick a time" of the request forms (Public-v2-Booking, "Consultation request"): four weeks of days in a bordered box, the
// past ones greyed out, a legend; then the six times as round pills, three across (two on a narrow page). They are only suggestions (the
// owner confirms a time, rule R2), so no time is ever marked taken, and a time that has already passed today is the only one greyed out.
export function DateTimePicker({ now, date, slot, onDate, onSlot, dateError, slotError }: Props) {
  if (now === null) {
    return (
      <div aria-busy="true" role="status" aria-label="Loading the calendar">
        <Skeleton className="h-7 w-[130px]" />
        <Skeleton block className="mt-4 h-[330px] w-full" />
        <Skeleton className="mt-9 h-7 w-[130px]" />
        <Skeleton block className="mt-4 h-[54px] w-full" />
      </div>
    );
  }

  const days = calendarDays(now.date);

  return (
    <div>
      <div role="group" aria-labelledby="request-date-label" aria-describedby={dateError ? "request-date-message" : undefined}>
        <h2 id="request-date-label" className={HEADING}>
          Pick a day
        </h2>
        <p className={`mt-1.5 text-[15px] leading-[23px] ${dateError ? "text-clay" : "text-ink-3"}`}>
          {date === "" && dateError ? "Nothing is chosen yet." : "The day you pick is a preference, not a booking."}
        </p>
        {/* Below 560 px of the page the box gives up its frame and its side padding, so that on a phone the days are 44 px across (the board's box
            would leave them 40). */}
        <div className={`mt-4 rounded-card border p-5 @max-[560px]/page:border-0 @max-[560px]/page:px-0 ${dateError ? "border-clay" : "border-line-1"}`}>
          <div className="text-[17px] font-semibold">{monthCaption(days)}</div>
          <div className="mt-[18px] grid grid-cols-7 gap-1.5 @max-[560px]/page:gap-1 pointer-coarse:gap-px">
            {WEEKDAYS.map((letter, index) => (
              <div key={index} aria-hidden="true" className="pb-1.5 text-center text-[12px] font-semibold text-ink-3">
                {letter}
              </div>
            ))}
            {days.map((day) => (
              <button
                key={day.date}
                type="button"
                // The number written on the button comes first (WCAG 2.5.3, label in name), then the whole date for a screen reader.
                aria-label={`${day.day}, ${describeDay(day.date)}`}
                aria-pressed={day.date === date}
                disabled={day.past}
                onClick={() => onDate(day.date)}
                className={`flex aspect-square min-h-10 flex-col items-center justify-center gap-0.5 rounded-card border text-[15px] transition-colors duration-(--t-state) ease-linear focus-visible:focus-ring pointer-coarse:min-h-11 ${
                  day.date === date
                    ? "border-ink bg-ink font-semibold text-paper"
                    : day.past
                      ? "cursor-default border-line-soft bg-paper-glint font-medium text-ink-faint"
                      : "cursor-pointer border-line-1 bg-paper font-medium text-ink hover:border-ink"
                }`}
              >
                {/* The first day of a month shows the month above its number, as the first week of a new month does on a wall calendar. The
                    month is drawn from data-month as generated content, not written as text, so the only words on the button are its number,
                    which its name starts with. The name has the whole date anyway. */}
                {day.monthStart ? (
                  <span
                    data-month={MONTH_ABBREVIATIONS[Number(day.date.slice(5, 7)) - 1]}
                    className="grid justify-items-center gap-0.5 before:text-[10px] before:font-medium before:opacity-70 before:content-[attr(data-month)]"
                  >
                    {day.day}
                  </span>
                ) : (
                  <span>{day.day}</span>
                )}
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-[18px] text-[13px] text-ink-3">
            <span className="inline-flex items-center gap-[7px]">
              <span aria-hidden="true" className="size-3.5 rounded-[4px] bg-ink" />
              Chosen
            </span>
            <span className="inline-flex items-center gap-[7px]">
              <span aria-hidden="true" className="size-3.5 rounded-[4px] border border-line-1 bg-paper" />
              Open
            </span>
            <span className="inline-flex items-center gap-[7px]">
              <span aria-hidden="true" className="size-3.5 rounded-[4px] border border-line-soft bg-paper-glint" />
              Past
            </span>
          </div>
        </div>
        {dateError ? <Problem id="request-date-message" message={dateError} /> : null}
      </div>

      <div role="group" aria-labelledby="request-slot-label" aria-describedby={slotError ? "request-slot-message" : undefined} className="mt-9">
        <h2 id="request-slot-label" className={HEADING}>
          Pick a time
        </h2>
        <p className="mt-1.5 text-[15px] leading-[23px] text-ink-3">{`${countWord(TIME_SLOTS.length)} slots a day. The one you pick is a preference, not a booking.`}</p>
        <div className="mt-4 grid grid-cols-3 gap-2.5 @max-[560px]/page:grid-cols-2">
          {TIME_SLOTS.map((time) => {
            const closed = date !== "" && !isSlotOpen(date, time, now);
            return (
              <button
                key={time}
                type="button"
                aria-pressed={time === slot}
                disabled={closed}
                onClick={() => onSlot(time)}
                className={`press inline-flex h-[54px] items-center justify-center gap-2 rounded-pill border text-[16px] font-medium transition-colors duration-(--t-state) ease-linear focus-visible:focus-ring ${
                  time === slot
                    ? "border-ink bg-ink text-paper"
                    : closed
                      ? "cursor-not-allowed border-line-soft bg-paper-glint text-ink-faint"
                      : "border-line-1 bg-paper text-ink hover:border-ink"
                }`}
              >
                {time}
                {closed ? <span className="text-[12px] font-medium text-ink-faint">passed</span> : null}
              </button>
            );
          })}
        </div>
        {slotError ? <Problem id="request-slot-message" message={slotError} /> : null}
      </div>
    </div>
  );
}
