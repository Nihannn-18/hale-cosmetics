"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

import { magnetHandlers } from "@/lib/magnet";

const handlers = magnetHandlers(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

// An ordinary link that leans a few pixels toward the pointer (the hero's dark button, Hale Landing.dc.html). Its own movement is
// added to the properties that take time, so its colour change keeps the button's own duration and easing.
export function MagneticLink({ style, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props} {...handlers} style={{ ...style, transitionProperty: "color, background-color, translate" }} />;
}
