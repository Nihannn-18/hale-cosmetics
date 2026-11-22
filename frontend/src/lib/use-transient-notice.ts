"use client";

import { useEffect, useRef, useState } from "react";

// The dashboard's notice (Notice, DS-v2-Components.dc.html) shows for three seconds after something worked, then goes. `show` puts a new
// message up and starts the three seconds again; the message is kept after it has gone so the pill can fade out with its words.
export const NOTICE_MS = 3000;

export function useTransientNotice(): { message: string; visible: boolean; show: (message: string) => void } {
  const [state, setState] = useState({ message: "", visible: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function show(message: string) {
    if (timer.current) clearTimeout(timer.current);
    setState({ message, visible: true });
    timer.current = setTimeout(() => setState((current) => ({ ...current, visible: false })), NOTICE_MS);
  }

  return { message: state.message, visible: state.visible, show };
}
