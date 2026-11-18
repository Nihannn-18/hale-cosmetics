import { statusTone, statusWord, type StatusTone } from "@/lib/order-status";
import type { OrderStatus } from "@/lib/orders";

// The colours of the designs' status chips: outlined and quiet, green for good news, clay for bad.
const TONES: Record<StatusTone, { chip: string; dot: string }> = {
  neutral: { chip: "border-espresso-900/25 text-espresso-900/70", dot: "bg-espresso-900/40" },
  good: { chip: "border-forest-500/40 bg-forest-500/8 text-forest-700", dot: "bg-forest-500" },
  bad: { chip: "border-clay-500/40 bg-clay-500/7 text-clay-700", dot: "bg-clay-500" },
};

// An order's status as a chip. The designs draw it two ways: the account list's chip has no dot (24px high), and the
// confirmation's has a small dot (26px high). The Completed colour follows the account list (green).
export function StatusBadge({ status, variant = "plain" }: { status: OrderStatus; variant?: "plain" | "dot" }) {
  const tone = TONES[statusTone(status)];

  if (variant === "dot") {
    return (
      <span
        className={`inline-flex h-[26px] items-center gap-[7px] rounded-[13px] border px-[11px] text-[10px] uppercase tracking-[0.12em] ${tone.chip}`}
      >
        <span aria-hidden="true" className={`size-[5px] rounded-full ${tone.dot}`} />
        {statusWord(status)}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex h-6 items-center gap-[6px] rounded-[12px] border px-[10px] text-[10px] uppercase tracking-[0.1em] ${tone.chip}`}
    >
      {statusWord(status)}
    </span>
  );
}
