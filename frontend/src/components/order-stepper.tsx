import { formatDay, type TrackStep } from "@/lib/order-status";

const BAR = { reached: "bg-champagne-500", pending: "bg-espresso-900/15", cancelled: "bg-clay-500" } as const;
const LABEL = { reached: "text-espresso-900", pending: "text-espresso-900/68", cancelled: "text-clay-700" } as const;
const FOR_SCREEN_READERS = { reached: "Reached", pending: "Not reached yet", cancelled: "The order ended here" } as const;

// The shop's stepper is a little narrower than the dashboard's (the designs draw them at 90px and 110px a step).
const SIZES = {
  customer: { list: "mt-[26px]", step: "flex-[1_1_90px]" },
  owner: { list: "mt-[30px]", step: "flex-[1_1_110px]" },
} as const;

// The stepper of the Track an order design: a thin bar per step, gold once the order has been there, its name and, under
// it, the day it got there (a dash until it does). Which steps to draw is decided by trackSteps, not here.
export function OrderStepper({ steps, size = "customer" }: { steps: TrackStep[]; size?: keyof typeof SIZES }) {
  return (
    <ol className={`${SIZES[size].list} flex flex-wrap`}>
      {steps.map((step) => (
        <li key={step.status} className={`min-w-0 ${SIZES[size].step}`}>
          <div aria-hidden="true" className={`h-[2px] ${BAR[step.state]}`} />
          <div className={`mt-[10px] text-[11px] uppercase tracking-[0.1em] ${LABEL[step.state]}`}>
            {step.label}
            <span className="sr-only">. {FOR_SCREEN_READERS[step.state]}</span>
          </div>
          <div className="mt-1 text-[11px] text-espresso-900/68">{step.at ? formatDay(step.at) : "—"}</div>
        </li>
      ))}
    </ol>
  );
}
