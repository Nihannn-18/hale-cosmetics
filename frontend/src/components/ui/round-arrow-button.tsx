import type { ComponentProps } from "react";

// The round arrow button (DS-v2-Components.dc.html): a 48 px white circle with a hairline, a soft shadow and a chevron, for the
// carousel's previous and next. It is at least 44 px to hit, always named for a screen reader, and fades and stops answering at the end.
const CHEVRON = {
  previous: "M14.5 5.5 8 12l6.5 6.5",
  next: "M9.5 5.5 16 12l-6.5 6.5",
} as const;

export function RoundArrowButton({
  direction,
  label,
  tone = "solid",
  ...button
}: Omit<ComponentProps<"button">, "children" | "aria-label"> & {
  direction: "previous" | "next";
  label: string;
  // The landing page's carousel arrows are light glass over the page.
  tone?: "solid" | "glass";
}) {
  const look = button.disabled
    ? "border-line-soft bg-paper text-ink-faint cursor-not-allowed"
    : tone === "glass"
      ? "glass-badge shadow-elev-1"
      : "border-line-1 bg-paper text-ink shadow-elev-1";

  return (
    <button
      type="button"
      aria-label={label}
      className={`press inline-flex size-12 min-h-11 items-center justify-center rounded-pill border focus-visible:focus-ring ${look}`}
      {...button}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={CHEVRON[direction]} />
      </svg>
    </button>
  );
}
