"use client";

import { useState } from "react";

import { SceneCanvas } from "@/components/scene-canvas";

// The picture beside the customer's log in and register forms, and the landing page's hero. It is decorative, so screen
// readers skip it. The script line is the design's one script line for a page (font.script: once per page, never for
// information): the landing page has its own under the heading, so its hero panel leaves this one out.
//
// The "side" look is short on a phone (220 px) and square-ish from 768 px, which suits a panel above or beside a form. The
// "hero" look is the landing design's own: square-ish at every width.
const LOOKS = {
  side: "h-[220px] md:aspect-[1/1.06] md:h-auto",
  hero: "aspect-[1/1.06]",
};

export function ScenePanel({
  className = "",
  variant = "side",
  script = true,
}: {
  className?: string;
  variant?: keyof typeof LOOKS;
  script?: boolean;
}) {
  const [ready, setReady] = useState(false);

  return (
    <div data-scene-panel className={`relative overflow-hidden rounded-md bg-sand-200 ${LOOKS[variant]} ${className}`}>
      <div
        data-scene-stage
        aria-hidden="true"
        className={`absolute inset-0 transition-opacity duration-(--motion-slow) ease-hale motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`}
      >
        <SceneCanvas onReady={() => setReady(true)} />
      </div>
      {script ? (
        <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center font-script text-[24px] leading-none text-champagne-700 md:bottom-5 md:text-[28px]">
          Beauty inspired by real life
        </p>
      ) : null}
    </div>
  );
}
