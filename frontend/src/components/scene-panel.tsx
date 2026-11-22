"use client";

import { useState } from "react";

import { SceneCanvas } from "@/components/scene-canvas";

// The picture beside the customer's log in and register forms. It is decorative, so screen readers skip it. (The landing page's hero
// used it too until the redesign made the hero a photograph; the login pages lose it in the redesign's step 12.) The look is short on a
// phone (220 px) and square-ish from 768 px, which suits a panel above or beside a form.
const LOOK = "h-[220px] md:aspect-[1/1.06] md:h-auto";

export function ScenePanel({ className = "" }: { className?: string }) {
  const [ready, setReady] = useState(false);

  return (
    <div data-scene-panel className={`relative overflow-hidden rounded-md bg-sand-200 ${LOOK} ${className}`}>
      <div
        data-scene-stage
        aria-hidden="true"
        className={`absolute inset-0 transition-opacity duration-(--motion-slow) ease-hale motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`}
      >
        <SceneCanvas onReady={() => setReady(true)} />
      </div>
      <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center font-script text-[24px] leading-none text-champagne-700 md:bottom-5 md:text-[28px]">
        Beauty inspired by real life
      </p>
    </div>
  );
}
