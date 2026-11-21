import Link from "next/link";
import type { ComponentProps } from "react";

// The text link (DS-v2-Components.dc.html): 17 px at weight 500, its underline drawn from the left on hover or focus (240 ms). Ink, or the
// quiet grey. 44 px high on a touch screen.
export function TextLink({
  tone = "ink",
  ...link
}: ComponentProps<typeof Link> & { tone?: "ink" | "muted" }) {
  const colour = tone === "muted" ? "text-ink-3" : "text-ink";

  return (
    <Link
      className={`link-draw inline-flex items-center t-button focus-visible:focus-ring pointer-coarse:min-h-11 ${colour}`}
      {...link}
    />
  );
}
