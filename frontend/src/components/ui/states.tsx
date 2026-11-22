import Link from "next/link";
import type { ReactNode } from "react";

import { TextLink } from "@/components/ui/text-link";

// Empty, error, loading and confirmed (DS-v2-Components.dc.html, "Empty, error, loading, confirmed"). Calm boxes that say what happened
// and what to do, never a mood: an empty screen is an invitation to act, and an error explains and offers a way out.
const BOX = "flex min-h-[260px] flex-col items-center justify-center gap-3.5 rounded-card border border-line-1 p-8 text-center";
// A state that is the whole page's content (the shop's "Nothing matches that"): roomier, with the title at 20 px and the words at 16.
const PAGE_BOX = "flex flex-col items-center gap-3.5 rounded-card border border-line-1 px-8 py-18 text-center";
const TALL_BOX = "flex flex-col items-center gap-3.5 rounded-card border border-line-1 px-8 py-24 text-center";
const ICON = "inline-flex size-[60px] items-center justify-center rounded-pill";

const ICONS = {
  bag: (
    <>
      <path d="M5 8h14l-1.1 12.1a2 2 0 0 1-2 1.9H8.1a2 2 0 0 1-2-1.9Z" />
      <path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8" />
    </>
  ),
  search: (
    <>
      <path d="M11 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12Z" />
      <path d="M15.4 15.4 20 20" />
    </>
  ),
  calendar: (
    <>
      <path d="M5.5 7.5h13v12h-13z" />
      <path d="M5.5 11h13" />
      <path d="M9 5.5V8" />
      <path d="M15 5.5V8" />
    </>
  ),
} as const;

// `children` says more under the title, `icon` is the bag or the magnifying glass, and an action is a quiet link, or, with
// `button`, the ink-outlined round button the shop's "Clear the filter" is.
export function EmptyState({
  title,
  children,
  icon = "bag",
  action,
  page = false,
  tall = false,
}: {
  title: string;
  children?: ReactNode;
  icon?: keyof typeof ICONS;
  action?: { href: string; label: string; button?: boolean };
  page?: boolean;
  // Still roomier (96 px above and below), for an empty cart that is the whole page.
  tall?: boolean;
}) {
  const roomy = page || tall;
  return (
    <div className={tall ? TALL_BOX : roomy ? PAGE_BOX : BOX}>
      <span className={`${ICON} bg-paper-3 text-ink-3`}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {ICONS[icon]}
        </svg>
      </span>
      <div className={`${roomy ? "text-[20px]" : "text-[18px]"} font-semibold`}>{title}</div>
      {children ? <div className={`max-w-[420px] ${roomy ? "t-body" : "t-small"} text-ink-3`}>{children}</div> : null}
      {action ? (
        action.button ? (
          <Link
            href={action.href}
            className="press inline-flex h-12 items-center rounded-pill border border-ink bg-paper px-[22px] text-[16px] font-medium text-ink focus-visible:focus-ring pointer-coarse:min-h-11"
          >
            {action.label}
          </Link>
        ) : (
          <TextLink href={action.href}>{action.label}</TextLink>
        )
      ) : null}
    </div>
  );
}

// children is what to tell the person; the default is the reassurance the design gives. retry is the "Try again" button.
export function ErrorState({
  title,
  children = "Nothing was lost.",
  retry,
  page = false,
}: {
  title: string;
  children?: ReactNode;
  retry?: ReactNode;
  page?: boolean;
}) {
  return (
    <div role="alert" className={page ? PAGE_BOX : BOX}>
      <span className={`${ICON} bg-clay-tint text-clay`}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <path d="M12 7v6" />
          <path d="M12 16.6v.1" />
          <path d="M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16Z" />
        </svg>
      </span>
      <div className={`${page ? "text-[20px]" : "text-[18px]"} font-semibold`}>{title}</div>
      <div className={`max-w-[420px] ${page ? "t-body" : "t-small"} text-ink-3`}>{children}</div>
      {retry}
    </div>
  );
}

// A bar of a loading screen that shimmers (the one loop the design allows). 6 px corners for a line of text, 8 px for a block.
export function Skeleton({ block = false, className = "" }: { block?: boolean; className?: string }) {
  return <span aria-hidden="true" className={`skeleton block ${block ? "rounded-card" : "rounded-thumb"} ${className}`} />;
}

// The confirmation tick: it draws itself in green inside a pale green circle, and one ring spreads once behind it. `large` is the order
// confirmation's 84 px (the Components page draws 72).
export function Tick({ large = false }: { large?: boolean }) {
  const circle = large ? "size-[84px]" : "size-[72px]";

  return (
    <span aria-hidden="true" className={`relative inline-flex ${circle} items-center justify-center`}>
      <span className="ring-once absolute inset-0 rounded-pill border-2 border-green" />
      <span className={`inline-flex ${circle} items-center justify-center rounded-pill bg-green-tint text-green`}>
        <svg className="tick-draw" width={large ? 40 : 34} height={large ? 40 : 34} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5 10 17.5 19 7" />
        </svg>
      </span>
    </span>
  );
}
