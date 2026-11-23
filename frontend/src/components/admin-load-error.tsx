import type { ReactNode } from "react";

import { RetryButton } from "@/components/ui/retry-button";

// "We could not load this" on a dashboard page (Admin-v2-Core, "Could not load"): a card with a clay icon, the plain words, and Try again,
// which asks the server for the page again. Nothing was changed, so it says so.
export function AdminLoadError({
  title = "We could not load this",
  children = "Nothing has been changed or lost. The page could not read its data, which is our end, not yours.",
  retry = <RetryButton />,
}: {
  title?: string;
  children?: ReactNode;
  retry?: ReactNode;
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-card border border-line-1 bg-paper px-8 py-18 text-center">
      <span className="inline-flex size-[54px] items-center justify-center rounded-pill bg-clay-tint text-clay">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M12 7.5v5.5" />
          <path d="M12 16.4h.01" />
          <path d="M12 4.2a7.8 7.8 0 1 1 0 15.6 7.8 7.8 0 0 1 0-15.6Z" />
        </svg>
      </span>
      <div className="text-[19px] font-semibold">{title}</div>
      <div className="max-w-[400px] text-[15px] leading-6 text-ink-3">{children}</div>
      <div className="mt-2">{retry}</div>
    </div>
  );
}
