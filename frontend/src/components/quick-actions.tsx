"use client";

import { createContext, useContext, type ReactNode } from "react";

import { Notice } from "@/components/ui/notice";
import { useTransientNotice } from "@/lib/use-transient-notice";

// The one notice of a list whose rows have quick buttons (decided with the developer on 2026-11-23). It belongs to the list and not to a row,
// because a move can make its row leave the list (a Placed order that is confirmed leaves the Placed view) and the notice must outlast it.
const ShowNotice = createContext<(message: string) => void>(() => {});

export function QuickActions({ children }: { children: ReactNode }) {
  const notice = useTransientNotice();

  return (
    <ShowNotice.Provider value={notice.show}>
      <Notice message={notice.message} visible={notice.visible} tone="app" placement="top-center" />
      {children}
    </ShowNotice.Provider>
  );
}

export function useQuickNotice(): (message: string) => void {
  return useContext(ShowNotice);
}
