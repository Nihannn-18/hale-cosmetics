import { invoiceStatusWord, invoiceTone, type InvoiceStatus, type InvoiceTone } from "@/lib/invoices";

// The colours of the designs' status chips: outlined and quiet. An invoice that is still owed has a gold outline, a paid one is
// green and a void one is clay.
const TONES: Record<InvoiceTone, { chip: string; dot: string }> = {
  pending: { chip: "border-champagne-500 text-champagne-900", dot: "bg-champagne-500" },
  good: { chip: "border-forest-500/40 bg-forest-500/8 text-forest-700", dot: "bg-forest-500" },
  bad: { chip: "border-clay-500/40 bg-clay-500/7 text-clay-700", dot: "bg-clay-500" },
};

// An invoice's payment status as a chip. The design draws it two ways: the list's chip has no dot (24px high), and the detail's
// pill has a small dot (30px high).
export function InvoiceStatusBadge({ status, variant = "plain" }: { status: InvoiceStatus; variant?: "plain" | "dot" }) {
  const tone = TONES[invoiceTone(status)];

  if (variant === "dot") {
    return (
      <span className={`inline-flex h-[30px] items-center gap-[7px] rounded-[15px] border px-[13px] text-[10px] uppercase tracking-[0.12em] ${tone.chip}`}>
        <span aria-hidden="true" className={`size-[5px] rounded-full ${tone.dot}`} />
        {invoiceStatusWord(status)}
      </span>
    );
  }

  return (
    <span className={`inline-flex h-6 items-center rounded-[12px] border px-[10px] text-[10px] uppercase tracking-[0.1em] ${tone.chip}`}>
      {invoiceStatusWord(status)}
    </span>
  );
}
