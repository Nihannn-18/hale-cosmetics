import type { ReactNode } from "react";

import { TextLink } from "@/components/ui/text-link";

// Empty, error, loading and confirmed (DS-v2-Components.dc.html, "Empty, error, loading, confirmed"). Calm boxes that say what happened
// and what to do, never a mood: an empty screen is an invitation to act, and an error explains and offers a way out.
const BOX = "flex min-h-[260px] flex-col items-center justify-center gap-3.5 rounded-card border border-line-1 p-8 text-center";
const ICON = "inline-flex size-[60px] items-center justify-center rounded-pill";

export function EmptyState({ title, action }: { title: string; action?: { href: string; label: string } }) {
  return (
    <div className={BOX}>
      <span className={`${ICON} bg-paper-3 text-ink-3`}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 8h14l-1.1 12.1a2 2 0 0 1-2 1.9H8.1a2 2 0 0 1-2-1.9Z" />
          <path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8" />
        </svg>
      </span>
      <div className="text-[18px] font-semibold">{title}</div>
      {action ? <TextLink href={action.href}>{action.label}</TextLink> : null}
    </div>
  );
}

// children is what to tell the person; the default is the reassurance the design gives. retry is the "Try again" button.
export function ErrorState({ title, children = "Nothing was lost.", retry }: { title: string; children?: ReactNode; retry?: ReactNode }) {
  return (
    <div role="alert" className={BOX}>
      <span className={`${ICON} bg-clay-tint text-clay`}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <path d="M12 7v6" />
          <path d="M12 16.6v.1" />
          <path d="M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16Z" />
        </svg>
      </span>
      <div className="text-[18px] font-semibold">{title}</div>
      <div className="t-small text-ink-3">{children}</div>
      {retry}
    </div>
  );
}

// A bar of a loading screen that shimmers (the one loop the design allows). 6 px corners for a line of text, 8 px for a block.
export function Skeleton({ block = false, className = "" }: { block?: boolean; className?: string }) {
  return <span aria-hidden="true" className={`skeleton block ${block ? "rounded-card" : "rounded-thumb"} ${className}`} />;
}

// The confirmation tick: it draws itself in green inside a pale green circle, and one ring spreads once behind it.
export function Tick() {
  return (
    <span aria-hidden="true" className="relative inline-flex size-[72px] items-center justify-center">
      <span className="ring-once absolute inset-0 rounded-pill border-2 border-green" />
      <span className="inline-flex size-[72px] items-center justify-center rounded-pill bg-green-tint text-green">
        <svg className="tick-draw" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5 10 17.5 19 7" />
        </svg>
      </span>
    </span>
  );
}
