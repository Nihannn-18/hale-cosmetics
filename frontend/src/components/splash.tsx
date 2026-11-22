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

// The v2 splash (Public-v2-Landing-1440.dc.html, DS-v2-Motion.dc.html): a graphite cover over the whole page with the 3D bottle playing its
// intro and the owner's white logo drawn in from the left at 2.1 s. At 3.1 s the cover splits from the middle: its two halves slide apart over
// 900 ms (the symmetrical curve, because the cover slides in and out) while the bottle and the logo fade out in 320 ms, and the hero arrives
// beneath as it opens. It is for the eye, so a screen reader skips it, and a click or any key skips it. The phases are in lib/splash.ts. The
// part without hooks, so it can be tested. The board has no "click to skip" caption, so there is none.
export function SplashView({ phase, onSkip }: { phase: SplashPhase; onSkip: () => void }) {
  const split = phase === "opening" || phase === "done";
  const logoDrawn = phase !== "cover";
  const HALF = "absolute inset-y-0 w-1/2 bg-graphite transition-transform duration-900 ease-inout motion-reduce:transition-none";

  return (
    <div id="hale-splash" aria-hidden="true" onClick={onSkip} className="fixed inset-0 z-200 cursor-pointer overflow-hidden">
      <div data-splash-half="left" className={`${HALF} left-0 ${split ? "-translate-x-[101%]" : "translate-x-0"}`} />
      <div data-splash-half="right" className={`${HALF} right-0 ${split ? "translate-x-[101%]" : "translate-x-0"}`} />
      <div
        data-splash-stage
        className={`pointer-events-none absolute inset-0 transition-opacity duration-(--t-move) ease-inout motion-reduce:transition-none ${
          split ? "opacity-0" : "opacity-100"
        }`}
      >
        <SceneCanvas inSplash />
        <div className="absolute inset-x-0 bottom-[17%] flex justify-center">
          <div
            className={`w-[260px] overflow-hidden transition-[clip-path] duration-900 ease-hale motion-reduce:transition-none ${
              logoDrawn ? "[clip-path:inset(0_0%_0_0)]" : "[clip-path:inset(0_100%_0_0)]"
            }`}
          >
            <Image src="/logo-white.png" alt="" width={368} height={138} className="h-auto w-[260px]" preload />
          </div>
        </div>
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
// from the first paint. Here it takes over: it notes in a session cookie that it has been, tells the page it is up (the hero waits) and
// when it opens (the hero arrives), runs the timeline, and goes after 4 seconds, or 900 ms after a click or a key. Someone who asked for
// reduced motion never sees it.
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

    // The cover starts to split: the page is told, so the hero arrives as it opens and not after it is gone.
    function open() {
      setPhase(nextOnSkip);
      flag.open();
    }

    function skip() {
      timers.current.forEach(clearTimeout);
      open();
      timers.current = [setTimeout(finish, OPEN_MS)];
    }

    timers.current = [
      setTimeout(() => setPhase((current) => (current === "cover" ? "logo" : current)), LOGO_AT_MS),
      setTimeout(open, OPEN_AT_MS),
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
