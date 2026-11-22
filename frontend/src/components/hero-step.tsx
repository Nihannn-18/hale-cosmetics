"use client";

import type { ReactNode } from "react";

import { arrivesWithSplash, entranceWaits } from "@/lib/splash";
import { useSplash } from "@/lib/use-splash";

export type HeroStepName = "chip" | "lineOne" | "lineTwo" | "lineThree" | "caption" | "paragraph" | "actions";

// The hero's entrance of the v2 design (DS-v2-Motion.dc.html, "Page load"): the chip fades up at 300 ms; the three headline lines slide up
// out of their own masks (900 ms, 110 ms apart from 420 ms); the paragraph, the buttons and the caption follow. The photograph settles
// from a 1.08 zoom over 1.8 s. When there is a splash the hero arrives as the cover opens (the landing board's `with-splash`): each part is
// let go when the cover starts to split, with shorter delays counted from then (the board's 3160, 3200, 3310, 3420, 3700, 3820 and
// 3940 ms less the 3100 ms at which the cover opens). Class names are written out whole because Tailwind finds them by reading the
// source; a test checks each against the design's numbers.
const RISE = "transition-[opacity,translate] ease-hale motion-reduce:transition-none";
const RISE_HIDDEN = "opacity-0 translate-y-4";
const SHOWN = "opacity-100 translate-y-0";

type Spec = { tag: "span" | "p" | "div"; motion: string; timing: string; afterSplash: string; hidden: string; shown: string; mask?: boolean };

const STEPS: Record<HeroStepName, Spec> = {
  chip: { tag: "span", motion: `inline-flex ${RISE}`, timing: "duration-600 delay-300", afterSplash: "duration-600 delay-60", hidden: RISE_HIDDEN, shown: SHOWN },
  lineOne: { tag: "span", motion: "block transition-[translate] ease-hale motion-reduce:transition-none", timing: "duration-900 delay-420", afterSplash: "duration-900 delay-100", hidden: "translate-y-full", shown: "translate-y-0", mask: true },
  lineTwo: { tag: "span", motion: "block transition-[translate] ease-hale motion-reduce:transition-none", timing: "duration-900 delay-530", afterSplash: "duration-900 delay-210", hidden: "translate-y-full", shown: "translate-y-0", mask: true },
  lineThree: { tag: "span", motion: "block transition-[translate] ease-hale motion-reduce:transition-none", timing: "duration-900 delay-640", afterSplash: "duration-900 delay-320", hidden: "translate-y-full", shown: "translate-y-0", mask: true },
  paragraph: { tag: "p", motion: RISE, timing: "duration-600 delay-900", afterSplash: "duration-600 delay-600", hidden: RISE_HIDDEN, shown: SHOWN },
  actions: { tag: "div", motion: RISE, timing: "duration-600 delay-1020", afterSplash: "duration-600 delay-720", hidden: RISE_HIDDEN, shown: SHOWN },
  caption: { tag: "div", motion: RISE, timing: "duration-600 delay-1140", afterSplash: "duration-600 delay-840", hidden: RISE_HIDDEN, shown: SHOWN },
};

type ViewProps = { step: HeroStepName; hidden: boolean; withSplash?: boolean; className?: string; children: ReactNode };

// The part without hooks, so it can be tested.
export function HeroStepView({ step, hidden, withSplash = false, className = "", children }: ViewProps) {
  const spec = STEPS[step];
  const Tag = spec.tag;
  const classes = [spec.motion, withSplash ? spec.afterSplash : spec.timing, hidden ? spec.hidden : spec.shown, className].filter(Boolean).join(" ");
  const moving = <Tag className={classes}>{children}</Tag>;

  return spec.mask ? <span className="block overflow-hidden">{moving}</span> : moving;
}

// Held back while the cover is closed (under it, so nobody sees it wait) and let go when the cover starts to open. With no splash, or for
// someone who asked for reduced motion (who never gets one), it is simply in place: nothing changes, so nothing moves.
export function HeroStep(props: Omit<ViewProps, "hidden" | "withSplash">) {
  const splash = useSplash();
  return <HeroStepView {...props} hidden={entranceWaits(splash)} withSplash={arrivesWithSplash(splash)} />;
}

// The photograph behind the hero settles from a 1.08 zoom to 1 over 1.8 s as the cover opens (still at 1 for reduced motion).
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
