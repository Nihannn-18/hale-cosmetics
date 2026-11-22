"use client";

import type { ReactNode } from "react";

import { entranceWaits } from "@/lib/splash";
import { useSplash } from "@/lib/use-splash";

export type HeroStepName = "chip" | "lineOne" | "lineTwo" | "lineThree" | "caption" | "paragraph" | "actions";

// The hero's entrance of the v2 design (DS-v2-Motion.dc.html, "Page load"): the chip fades up at 300 ms; the three headline lines slide up
// out of their own masks (900 ms, 110 ms apart from 420 ms); the caption, the paragraph and the buttons follow. The photograph settles
// from a 1.08 zoom over 1.8 s. When the splash ends each part is let go in the same order. Class names are written out whole because
// Tailwind finds them by reading the source; a test checks each against the design's numbers.
const RISE = "transition-[opacity,translate] ease-hale motion-reduce:transition-none";
const RISE_HIDDEN = "opacity-0 translate-y-4";
const SHOWN = "opacity-100 translate-y-0";

type Spec = { tag: "span" | "p" | "div"; motion: string; timing: string; hidden: string; shown: string; mask?: boolean };

const STEPS: Record<HeroStepName, Spec> = {
  chip: { tag: "span", motion: `inline-flex ${RISE}`, timing: "duration-600 delay-300", hidden: RISE_HIDDEN, shown: SHOWN },
  lineOne: { tag: "span", motion: "block transition-[translate] ease-hale motion-reduce:transition-none", timing: "duration-900 delay-420", hidden: "translate-y-full", shown: "translate-y-0", mask: true },
  lineTwo: { tag: "span", motion: "block transition-[translate] ease-hale motion-reduce:transition-none", timing: "duration-900 delay-530", hidden: "translate-y-full", shown: "translate-y-0", mask: true },
  lineThree: { tag: "span", motion: "block transition-[translate] ease-hale motion-reduce:transition-none", timing: "duration-900 delay-640", hidden: "translate-y-full", shown: "translate-y-0", mask: true },
  paragraph: { tag: "p", motion: RISE, timing: "duration-600 delay-900", hidden: RISE_HIDDEN, shown: SHOWN },
  actions: { tag: "div", motion: RISE, timing: "duration-600 delay-1020", hidden: RISE_HIDDEN, shown: SHOWN },
  caption: { tag: "div", motion: RISE, timing: "duration-600 delay-1140", hidden: RISE_HIDDEN, shown: SHOWN },
};

type ViewProps = { step: HeroStepName; hidden: boolean; className?: string; children: ReactNode };

// The part without hooks, so it can be tested.
export function HeroStepView({ step, hidden, className = "", children }: ViewProps) {
  const spec = STEPS[step];
  const Tag = spec.tag;
  const classes = [spec.motion, spec.timing, hidden ? spec.hidden : spec.shown, className].filter(Boolean).join(" ");
  const moving = <Tag className={classes}>{children}</Tag>;

  return spec.mask ? <span className="block overflow-hidden">{moving}</span> : moving;
}

// Held back while the splash is up (under its cover, so nobody sees it wait) and let go when the splash ends. With no splash, or for
// someone who asked for reduced motion (who never gets one), it is simply in place: nothing changes, so nothing moves.
export function HeroStep(props: Omit<ViewProps, "hidden">) {
  const splash = useSplash();
  return <HeroStepView {...props} hidden={entranceWaits(splash)} />;
}

// The photograph behind the hero settles from a 1.08 zoom to 1 over 1.8 s when the splash ends (still at 1 for reduced motion).
export function HeroSettleView({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  return (
    <div
      className={`absolute inset-0 overflow-hidden transition-transform duration-1800 ease-hale motion-reduce:transition-none ${
        hidden ? "scale-[1.08]" : "scale-100"
      }`}
    >
      {children}
    </div>
  );
}

export function HeroSettle({ children }: { children: ReactNode }) {
  const splash = useSplash();
  return <HeroSettleView hidden={entranceWaits(splash)}>{children}</HeroSettleView>;
}
