"use client";

import { useEffect } from "react";

import { finishMorph } from "@/lib/view-transition";

// Put on the product page: when it is on screen, a card's picture that is travelling here can land (see lib/view-transition.ts). It
// renders nothing, and does nothing when the person did not come from a card.
export function MorphArrival() {
  useEffect(() => {
    const frame = requestAnimationFrame(finishMorph);
    return () => cancelAnimationFrame(frame);
  }, []);

  return null;
}
