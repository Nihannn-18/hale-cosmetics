"use client";

import { useSyncExternalStore } from "react";

import { browserSplashFlag, type SplashFlagState } from "@/lib/splash";

// On the server, and until the page has hydrated, no splash is known to be up.
const SERVER_STATE: SplashFlagState = { active: false, played: false, opening: false };

export function useSplash(): SplashFlagState {
  const flag = browserSplashFlag();
  return useSyncExternalStore(flag.subscribe, flag.getSnapshot, () => SERVER_STATE);
}
