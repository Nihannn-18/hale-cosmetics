import type { ReactNode } from "react";

// The small chip above a heading (DS-v2-Components.dc.html, "Eyebrow chip"): light grey on a light ground, dark glass over a
// photograph. 36 px high and fully round; sentence case, never capitals.
export function EyebrowChip({ tone = "light", children }: { tone?: "light" | "photo"; children: ReactNode }) {
  const look = tone === "photo" ? "glass-photo" : "bg-paper-3 text-ink-2";

  return <span className={`inline-flex h-9 items-center rounded-pill px-5 t-label ${look}`}>{children}</span>;
}
