"use client";

import dynamic from "next/dynamic";
import { Component, useState, useSyncExternalStore, type ReactNode } from "react";

import { chooseSceneMode, type SceneMode } from "@/lib/scene-mode";

// The 3D library is large, so it is fetched only in the browser, after the page is on screen. Until it arrives
// (and if it never does) the panel is a calm sand ground, so nothing jumps and nothing is missing.
const BottleScene = dynamic(() => import("@/components/bottle-scene").then((module) => module.BottleScene), {
  ssr: false,
});

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const reduced = window.matchMedia(REDUCED_MOTION);
  reduced.addEventListener("change", onChange);
  window.addEventListener("resize", onChange);
  return () => {
    reduced.removeEventListener("change", onChange);
    window.removeEventListener("resize", onChange);
  };
}

function currentMode(): SceneMode {
  return chooseSceneMode({
    reducedMotion: window.matchMedia(REDUCED_MOTION).matches,
    width: window.innerWidth,
    cores: navigator.hardwareConcurrency,
  });
}

// The server cannot know the person's screen or settings, so it renders no scene (null). The browser then reads
// them and picks "live" or "still". useSyncExternalStore is React's way to read such outside values safely.
function useSceneMode(): SceneMode | null {
  return useSyncExternalStore<SceneMode | null>(subscribe, currentMode, () => null);
}

// If the browser cannot make a WebGL context, or the scene throws, the panel stays the sand ground. A React
// error boundary has to be a class component; there is no hook for it.
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("The 3D scene could not start; the panel stays plain.", error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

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
  const mode = useSceneMode();
  const [ready, setReady] = useState(false);

  return (
    <div data-scene-panel className={`relative overflow-hidden rounded-md bg-sand-200 ${LOOKS[variant]} ${className}`}>
      <div
        data-scene-stage
        aria-hidden="true"
        className={`absolute inset-0 transition-opacity duration-(--motion-slow) ease-hale motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`}
      >
        {mode ? (
          <SceneBoundary>
            <BottleScene key={mode} still={mode === "still"} onReady={() => setReady(true)} />
          </SceneBoundary>
        ) : null}
      </div>
      {script ? (
        <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center font-script text-[24px] leading-none text-champagne-700 md:bottom-5 md:text-[28px]">
          Beauty inspired by real life
        </p>
      ) : null}
    </div>
  );
}
