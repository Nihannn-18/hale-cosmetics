import type { ChipTone } from "@/lib/customers";

// The colours of the designs' chips: outlined and quiet. A customer who needs a consultation has a gold outline, one who may
// request a treatment is green, and one the last consultation found not suitable is clay.
const TONES: Record<ChipTone, string> = {
  pending: "border-champagne-500 text-champagne-900",
  good: "border-forest-500/40 bg-forest-500/8 text-forest-700",
  bad: "border-clay-500/40 bg-clay-500/7 text-clay-700",
};

// A customer's consultation status as a chip. The design draws it two ways: the list's chip is 24px high with a word in small
// capitals, and the customer screen has a longer line, 30px high ("Eligible — consultation 28 Oct 2026, suitable").
export function EligibilityChip({ text, tone, size = "chip" }: { text: string; tone: ChipTone; size?: "chip" | "line" }) {
  if (size === "line") {
    return (
      <span className={`inline-flex min-h-[30px] items-center rounded-[15px] border px-[13px] py-1 text-[11px] uppercase tracking-[0.1em] ${TONES[tone]}`}>
        {text}
      </span>
    );
  }
  return <span className={`inline-flex h-6 items-center whitespace-nowrap rounded-[12px] border px-[10px] text-[10px] uppercase tracking-[0.1em] ${TONES[tone]}`}>{text}</span>;
}
