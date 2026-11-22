import { formatDate, type TrackStep } from "@/lib/order-status";

const FOR_SCREEN_READERS = { reached: "Reached", pending: "Not reached yet", cancelled: "The order ended here" } as const;

const CIRCLE = {
  reached: "bg-ink text-paper",
  pending: "border-2 border-line-1 bg-paper",
  cancelled: "bg-clay text-paper",
} as const;

// The order tracker's steps (Public-v2-Shopping, "Track"): a line with a 28 px circle for each step, filled ink with a tick for a step the
// order has reached, white with a grey ring for one it has not, clay with a cross where it ended; under each its name and the day it got
// there (a dash until it does). The line runs from the first circle to the last and fills as far as the order has got, from the left, once
// the page is open. Which steps to draw is decided by trackSteps, not here.
export function TrackTimeline({ steps }: { steps: TrackStep[] }) {
  const count = steps.length;
  const reached = steps.filter((step) => step.state !== "pending").length;
  // Circles are at the middles of equal columns, so the line starts and ends at the middles of the first and last column.
  const inset = `${50 / count}%`;
  const filled = `${(Math.max(reached - 1, 0) / count) * 100}%`;

  return (
    <div className="relative mt-[34px]">
      <div aria-hidden="true" className="absolute top-[13px] h-0.5 bg-line-1" style={{ left: inset, right: inset }} />
      <div aria-hidden="true" className="line-fill absolute top-[13px] h-0.5 bg-ink" style={{ left: inset, width: filled }} />
      <ol className="relative flex">
        {steps.map((step) => (
          <li key={step.status} className="min-w-0 flex-1 text-center">
            <span className={`mx-auto flex size-7 items-center justify-center rounded-pill ${CIRCLE[step.state]}`}>
              {step.state === "reached" ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5 10 17.5 19 7" />
                </svg>
              ) : null}
              {step.state === "cancelled" ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6 18 18" />
                  <path d="M18 6 6 18" />
                </svg>
              ) : null}
            </span>
            <div className={`mt-2.5 text-[14px] font-medium ${step.state === "pending" ? "text-ink-3" : "text-ink"}`}>
              {step.label}
              <span className="sr-only">. {FOR_SCREEN_READERS[step.state]}</span>
            </div>
            <div className="text-[13px] text-ink-3">{step.at ? formatDate(step.at) : "—"}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}
