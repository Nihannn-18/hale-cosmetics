"use client";

import type { ComponentProps } from "react";

import { PillButton } from "@/components/ui/pill-button";
import { magnetHandlers } from "@/lib/magnet";

const handlers = magnetHandlers(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

// The hero's primary pill (DS-v2-Components.dc.html): it leans a few pixels (3.5 at most) toward the pointer and comes back, and stays put
// for reduced motion. Its own movement is added to the properties that take time, so its colour change keeps its own duration and easing.
export function MagneticPill({ style, ...props }: ComponentProps<typeof PillButton> & { href: string }) {
  return <PillButton {...props} {...handlers} style={{ ...style, transitionProperty: "color, background-color, translate" }} />;
}
