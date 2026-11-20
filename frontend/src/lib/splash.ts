// The design's splash (Hale Landing.dc.html): a full-screen intro with the 3D bottle, shown once a session on the landing page. At
// 2.1 seconds the logo is drawn in from the left, at 3.1 the screen splits open from the middle, at 4.0 it is gone. A click or any
// key skips it. The rules are plain functions so they can be tested without a browser.

export type SplashPhase = "cover" | "logo" | "opening" | "done";

export const LOGO_AT_MS = 2100;
export const OPEN_AT_MS = 3100;
export const END_AT_MS = 4000;
// How long the split takes (motion.reveal in the design: 900 ms), and so how long a skip waits before the screen is gone.
export const OPEN_MS = 900;

export function phaseAt(elapsedMs: number): SplashPhase {
  if (elapsedMs >= END_AT_MS) return "done";
  if (elapsedMs >= OPEN_AT_MS) return "opening";
  if (elapsedMs >= LOGO_AT_MS) return "logo";
  return "cover";
}

// Skipping opens the screen at once, from wherever it had got to; skipping something already opening or gone changes nothing.
export function nextOnSkip(phase: SplashPhase): SplashPhase {
  return phase === "cover" || phase === "logo" ? "opening" : phase;
}

// Once a session, and never for someone who has asked for reduced motion (a four second screen that does not move is only a wait).
export function shouldShowSplash({ seen, reducedMotion }: { seen: boolean; reducedMotion: boolean }): boolean {
  return !seen && !reducedMotion;
}

// The hero's text enters after the splash (Hale Landing.dc.html sets heroIn when the splash ends), so it is held back while the splash is
// up. When there is no splash (seen already, reduced motion, or before the page runs) there is no entrance to wait for: it is simply there.
export function entranceWaits(splash: SplashFlagState): boolean {
  return splash.active;
}

// A session cookie, not session storage, so the server can leave the cover off the page for a visitor who has seen it (otherwise
// the page would show for a moment before the cover came over it). It holds nothing but "yes".
export const SPLASH_COOKIE = "hale-splash-seen";

export type SplashFlagState = { active: boolean; played: boolean };

export type SplashFlag = {
  subscribe(listener: () => void): () => void;
  getSnapshot(): SplashFlagState;
  start(): void;
  end(): void;
};

// What the splash tells the rest of the page: while it is up the hero's 3D scene waits (two scenes at once is a lot for a phone),
// and once it has been the hero does not play the same intro again. Held outside React, in the shape useSyncExternalStore wants.
export function createSplashFlag(): SplashFlag {
  const listeners = new Set<() => void>();
  let state: SplashFlagState = { active: false, played: false };

  function set(next: SplashFlagState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => state,
    start() {
      if (!state.active) set({ active: true, played: state.played });
    },
    end() {
      if (state.active) set({ active: false, played: true });
    },
  };
}

let shared: SplashFlag | null = null;

export function browserSplashFlag(): SplashFlag {
  shared ??= createSplashFlag();
  return shared;
}
