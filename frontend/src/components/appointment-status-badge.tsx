import { appointmentStatusWord, appointmentTone, type AppointmentStatus, type AppointmentTone } from "@/lib/booking";

// The colours of the designs' status chips: outlined and quiet. A request that is waiting for the owner has a gold outline,
// good news is green and bad news is clay.
const TONES: Record<AppointmentTone, { chip: string; dot: string }> = {
  pending: { chip: "border-champagne-500 text-champagne-900", dot: "bg-champagne-500" },
  good: { chip: "border-forest-500/40 bg-forest-500/8 text-forest-700", dot: "bg-forest-500" },
  bad: { chip: "border-clay-500/40 bg-clay-500/7 text-clay-700", dot: "bg-clay-500" },
};

// A booking's status as a chip. The designs draw it four ways: the account list's chip has no dot (26px high), the dashboard
// inbox's is the same a little smaller (24px, "compact"), the overview's list of today's appointments is smaller still (22px,
// "small"), and the "request received" chip has a small dot (28px high). label replaces the lifecycle word where the design says
// something else, as "Awaiting confirmation" does for a request that was just sent.
export function AppointmentStatusBadge({
  status,
  label,
  variant = "plain",
}: {
  status: AppointmentStatus;
  label?: string;
  variant?: "plain" | "compact" | "small" | "dot";
}) {
  const tone = TONES[appointmentTone(status)];
  const words = label ?? appointmentStatusWord(status);

  if (variant === "dot") {
    return (
      <span
        className={`inline-flex h-7 items-center gap-[7px] rounded-[14px] border px-3 text-[10px] uppercase tracking-[0.12em] ${tone.chip}`}
      >
        <span aria-hidden="true" className={`size-[5px] rounded-full ${tone.dot}`} />
        {words}
      </span>
    );
  }

  if (variant === "small") {
    return (
      <span
        className={`inline-flex h-[22px] items-center rounded-[11px] border px-[9px] text-[9px] uppercase tracking-[0.1em] ${tone.chip}`}
      >
        {words}
      </span>
    );
  }

  if (variant === "compact") {
    return (
      <span
        className={`inline-flex h-6 items-center rounded-[12px] border px-[10px] text-[10px] uppercase tracking-[0.1em] ${tone.chip}`}
      >
        {words}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex h-[26px] items-center rounded-[13px] border px-[11px] text-[10px] uppercase tracking-[0.1em] ${tone.chip}`}
    >
      {words}
    </span>
  );
}
