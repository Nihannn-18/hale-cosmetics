"use client";

import type { ReactNode } from "react";

import { entranceWaits } from "@/lib/splash";
import { useSplash } from "@/lib/use-splash";

export type HeroStepName = "eyebrow" | "lineOne" | "lineTwo" | "paragraph" | "actions" | "script";

// The hero's entrance, from Hale Landing.dc.html: when the splash ends each part fades and rises into place, one after another.
// The eyebrow takes 700 ms. The two heading lines slide up out of their own line's mask (800 ms, the second 110 ms later). The sentence
// follows 220 ms later and the buttons 330 ms later (800 ms each). The script line only fades (900 ms, after 700 ms). Class names are
// written out whole because Tailwind finds them by reading the source. The classes are the design's numbers; a test checks each.
const MOVE = "transition-[opacity,translate] ease-hale motion-reduce:transition-none";
const RISE_HIDDEN = "opacity-0 translate-y-[14px]";
const SHOWN = "opacity-100 translate-y-0";

type Spec = { tag: "p" | "div" | "span"; motion: string; timing: string; hidden: string; shown: string; mask?: boolean };

const STEPS: Record<HeroStepName, Spec> = {
  eyebrow: { tag: "p", motion: MOVE, timing: "duration-700", hidden: RISE_HIDDEN, shown: SHOWN },
  lineOne: { tag: "span", motion: `block ${MOVE}`, timing: "duration-800", hidden: "opacity-0 translate-y-full", shown: SHOWN, mask: true },
  lineTwo: { tag: "span", motion: `block ${MOVE}`, timing: "duration-800 delay-110", hidden: "opacity-0 translate-y-full", shown: SHOWN, mask: true },
  paragraph: { tag: "p", motion: MOVE, timing: "duration-800 delay-220", hidden: RISE_HIDDEN, shown: SHOWN },
  actions: { tag: "div", motion: MOVE, timing: "duration-800 delay-330", hidden: RISE_HIDDEN, shown: SHOWN },
  script: {
    tag: "p",
    motion: "transition-opacity ease-hale motion-reduce:transition-none",
    timing: "duration-900 delay-700",
    hidden: "opacity-0",
    shown: "opacity-100",
  },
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
