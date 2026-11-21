"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

// "Try again" on an error state: a quiet, ink-outlined pill, 44 px high. The view is the part without hooks, so it can be tested.
export function RetryButtonView({ pending, onClick }: { pending: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending || undefined}
      onClick={onClick}
      className="press inline-flex h-action items-center rounded-pill border border-ink bg-paper px-5 text-[15px] font-medium text-ink transition-colors duration-(--t-state) ease-linear focus-visible:focus-ring disabled:cursor-progress disabled:opacity-60"
    >
      Try again
    </button>
  );
}

// router.refresh() asks the server to render the page again, which asks the API again; the rest of the page (header, filters) stays
// where it is.
export function RetryButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return <RetryButtonView pending={pending} onClick={() => startTransition(() => router.refresh())} />;
}
