"use client";

import dynamic from "next/dynamic";
import { Component, useSyncExternalStore, type ReactNode } from "react";

import { chooseSceneMode, scenePlan, type SceneMode } from "@/lib/scene-mode";
import { useSplash } from "@/lib/use-splash";

// The 3D library is large, so it is fetched only in the browser, after the page is on screen. Until it arrives
// (and if it never does) the place it will go is just the ground behind it, so nothing jumps and nothing is missing.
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

// If the browser cannot make a WebGL context, or the scene throws, the place stays plain. A React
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

// The 3D bottle, drawn in whatever it is placed in: the hero panel, the sign in pages' panel, the splash. It draws nothing until the
// browser has chosen how (live or still), and not while the splash is up unless it is the splash itself (`inSplash`).
export function SceneCanvas({ onReady, inSplash = false }: { onReady?: () => void; inSplash?: boolean }) {
  const mode = useSceneMode();
  const splash = useSplash();
  const plan = scenePlan(mode, inSplash ? { active: false, played: false, opening: false } : splash);

  if (!plan.draw || !mode) return null;
  return (
    <SceneBoundary>
      <BottleScene key={mode} still={mode === "still"} skipIntro={plan.skipIntro} splash={inSplash} onReady={onReady} />
    </SceneBoundary>
  );
}
