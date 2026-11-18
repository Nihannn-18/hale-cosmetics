import {
  TIME_SLOTS,
  calendarDays,
  describeDay,
  isSlotOpen,
  monthCaption,
  type ColomboNow,
} from "@/lib/booking-time";

const GROUP_LABEL = "text-[11px] uppercase tracking-[0.18em]";
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const MONTH_ABBREVIATIONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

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
    <p id={id} role="alert" className="mt-[10px] text-[12px] text-clay-500">
      {message}
    </p>
  );
}

// The consultation form's "Preferred date" and "Preferred time": four weeks of days with the early ones greyed out, and the
// design's six times. They are only suggestions (the owner confirms a time, rule R2), so no time is ever marked taken.
export function DateTimePicker({ now, date, slot, onDate, onSlot, dateError, slotError }: Props) {
  if (now === null) {
    return (
      <div aria-busy="true" role="status" aria-label="Loading the calendar">
        <div aria-hidden="true" className="shimmer h-[14px] w-[120px] rounded-[2px]" />
        <div aria-hidden="true" className="shimmer mt-[14px] h-[250px] w-full rounded-md" />
        <div aria-hidden="true" className="shimmer mt-6 h-[14px] w-[120px] rounded-[2px]" />
        <div aria-hidden="true" className="shimmer mt-3 h-[42px] w-full rounded-md" />
      </div>
    );
  }

  const days = calendarDays(now.date);

  return (
    <div>
      <div role="group" aria-labelledby="consultation-date-label" aria-describedby={dateError ? "consultation-date-message" : undefined}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <div id="consultation-date-label" className={`${GROUP_LABEL} ${dateError ? "text-clay-500" : "text-espresso-900/45"}`}>
            Preferred date
          </div>
          <div className="text-[12px] text-espresso-900/55">{monthCaption(days)}</div>
        </div>
        <div className="mt-[14px] grid grid-cols-7 gap-1">
          {WEEKDAYS.map((letter, index) => (
            <div key={index} className="pb-[6px] text-center text-[10px] tracking-[0.08em] text-espresso-900/40" aria-hidden="true">
              {letter}
            </div>
          ))}
          {days.map((day) => (
            <button
              key={day.date}
              type="button"
              aria-label={describeDay(day.date)}
              aria-pressed={day.date === date}
              disabled={day.past}
              onClick={() => onDate(day.date)}
              className={`grid aspect-square min-h-10 place-items-center rounded-sm border text-[13px] leading-none transition-colors duration-(--motion-micro) ease-hale ${
                day.date === date ? "border-champagne-500" : "border-transparent"
              } ${day.past ? "cursor-default text-espresso-900/28" : "cursor-pointer text-espresso-900"}`}
            >
              {day.monthStart ? (
                <span className="grid justify-items-center gap-[3px]">
                  <span className="text-[9px] text-espresso-900/50">{MONTH_ABBREVIATIONS[Number(day.date.slice(5, 7)) - 1]}</span>
                  <span>{day.day}</span>
                </span>
              ) : (
                <span>{day.day}</span>
              )}
            </button>
          ))}
        </div>
        {dateError ? <Problem id="consultation-date-message" message={dateError} /> : null}
      </div>

      <div
        role="group"
        aria-labelledby="consultation-slot-label"
        aria-describedby={slotError ? "consultation-slot-message" : undefined}
        className="mt-6"
      >
        <div id="consultation-slot-label" className={`${GROUP_LABEL} ${slotError ? "text-clay-500" : "text-espresso-900/45"}`}>
          Preferred time
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {TIME_SLOTS.map((time) => {
            const closed = date !== "" && !isSlotOpen(date, time, now);
            return (
              <button
                key={time}
                type="button"
                aria-pressed={time === slot}
                disabled={closed}
                onClick={() => onSlot(time)}
                className={`min-h-[42px] rounded-md border px-4 text-[13px] transition-colors duration-(--motion-base) ease-hale ${
                  time === slot ? "border-champagne-500" : "border-espresso-900/20"
                } ${closed ? "cursor-default text-espresso-900/35" : "cursor-pointer text-espresso-900"}`}
              >
                {time}
              </button>
            );
          })}
        </div>
        {slotError ? <Problem id="consultation-slot-message" message={slotError} /> : null}
      </div>
    </div>
  );
}
