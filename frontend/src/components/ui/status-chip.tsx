import type { ReactNode } from "react";

import { CHIP_COLOURS, statusChip, type ChipTone, type StatusKind } from "@/lib/status-chip";

// The v2 status chip (DS-v2-Components.dc.html): a tinted pill with the status word in sentence case. 30 px high by default; 28 and
// 24 px for lists and tables. Colour is never the only signal, so the word is real text beside no icon.
const SIZES = {
  sm: "h-6 px-2.5 text-[12px]",
  md: "h-7 px-3 text-[13px]",
  lg: "h-[30px] px-3.5 text-[13px]",
} as const;

export type ChipSize = keyof typeof SIZES;

// A chip with its own words and tone, for what is not a lifecycle status (a customer's "Consultation needed").
// onTint is for a chip on a tinted table row (the design's waiting row): it is white, so it stands out from the row.
export function Chip({
  tone,
  size = "lg",
  onTint = false,
  children,
}: {
  tone: ChipTone;
  size?: ChipSize;
  onTint?: boolean;
  children: ReactNode;
}) {
  const colours = onTint ? CHIP_COLOURS[tone].classes.replace(/bg-\S+/, "bg-paper") : CHIP_COLOURS[tone].classes;

  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-pill font-semibold ${SIZES[size]} ${colours}`}>
      {children}
    </span>
  );
}

// A lifecycle status as a chip: the word and the colour both come from lib/status-chip.ts, the one mapping every screen shares.
export function StatusChip<K extends StatusKind>({
  kind,
  status,
  size,
  onTint,
}: {
  kind: K;
  status: Parameters<typeof statusChip<K>>[1];
  size?: ChipSize;
  onTint?: boolean;
}) {
  const { word, tone } = statusChip(kind, status);

  return (
    <Chip tone={tone} size={size} onTint={onTint}>
      {word}
    </Chip>
  );
}
