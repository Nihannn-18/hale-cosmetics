"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { SceneCanvas } from "@/components/scene-canvas";
import {
  browserSplashFlag,
  END_AT_MS,
  LOGO_AT_MS,
  nextOnSkip,
  OPEN_AT_MS,
  OPEN_MS,
  SPLASH_COOKIE,
  type SplashPhase,
} from "@/lib/splash";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

// The design's splash (Hale Landing.dc.html): a sand screen over the whole page with the 3D bottle playing its intro, the logo
// drawn in from the left at 2.1 s, then the screen splits open from the middle (900 ms). It is for the eye, so a screen reader skips
// it, and a click or any key skips it. The phases are in lib/splash.ts. The part without hooks, so it can be tested.
export function SplashView({ phase, onSkip }: { phase: SplashPhase; onSkip: () => void }) {
  const split = phase === "opening" || phase === "done";
  const logoDrawn = phase !== "cover";

  return (
    <div
      id="hale-splash"
      aria-hidden="true"
      onClick={onSkip}
      className={`fixed inset-0 z-200 cursor-pointer bg-sand-200 transition-[clip-path] duration-900 ease-hale motion-reduce:transition-none ${
        split ? "[clip-path:inset(50%_0_50%_0)]" : "[clip-path:inset(0_0_0_0)]"
      }`}
    >
      <div data-splash-stage className="absolute inset-0">
        <SceneCanvas inSplash />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-[17%] flex justify-center">
        <div
          className={`w-[240px] overflow-hidden transition-[clip-path] duration-900 ease-hale motion-reduce:transition-none ${
            logoDrawn ? "[clip-path:inset(0_0%_0_0)]" : "[clip-path:inset(0_100%_0_0)]"
          }`}
        >
          <Image src="/logo.png" alt="" width={366} height={135} className="h-auto w-[240px]" priority />
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-[42px] text-center text-[10px] uppercase tracking-[0.22em] text-espresso-900/68">
        Click or press any key to skip
      </div>
    </div>
  );
}

function subscribeReduced(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// The server draws this for a visitor who has not seen the splash this session (see splash-gate.tsx), so the cover is on the page
// from the first paint. Here it takes over: it notes in a session cookie that it has been, tells the page it is up (the hero's scene
// waits), runs the timeline, and goes after 4 seconds, or 900 ms after a click or a key. Someone who asked for reduced motion never
// sees it.
export function SplashOverlay() {
  const [phase, setPhase] = useState<SplashPhase>("cover");
  const [gone, setGone] = useState(false);
  const reduced = useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED_MOTION).matches, () => false);
  const running = !gone && !reduced;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    // The first pass after the page loads still thinks reduced motion is off (the server could not know), so this asks the browser
    // itself before doing anything: someone who asked for reduced motion leaves no cookie and holds nothing back.
    if (!running || window.matchMedia(REDUCED_MOTION).matches) return;
    const flag = browserSplashFlag();
    const html = document.documentElement;
    const scrolling = html.style.overflow;

    // Once a session, and the page behind it does not scroll meanwhile.
    document.cookie = `${SPLASH_COOKIE}=1; path=/; SameSite=Lax`;
    html.style.overflow = "hidden";
    flag.start();

    function finish() {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      html.style.overflow = scrolling;
      flag.end();
      setGone(true);
    }

    function skip() {
      timers.current.forEach(clearTimeout);
      setPhase(nextOnSkip);
      timers.current = [setTimeout(finish, OPEN_MS)];
    }

    timers.current = [
      setTimeout(() => setPhase((current) => (current === "cover" ? "logo" : current)), LOGO_AT_MS),
      setTimeout(() => setPhase(nextOnSkip), OPEN_AT_MS),
      setTimeout(finish, END_AT_MS),
    ];
    window.addEventListener("keydown", skip);
    skipRef.current = skip;

    return () => {
      window.removeEventListener("keydown", skip);
      timers.current.forEach(clearTimeout);
      timers.current = [];
      html.style.overflow = scrolling;
      flag.end();
    };
  }, [running]);

  const skipRef = useRef<() => void>(() => {});

  if (!running) return null;
  return <SplashView phase={phase} onSkip={() => skipRef.current()} />;
}
