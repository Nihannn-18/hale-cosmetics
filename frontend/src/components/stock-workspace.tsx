"use client";

import { createContext, useContext, type ReactNode } from "react";

import { Notice } from "@/components/ui/notice";
import { useTransientNotice } from "@/lib/use-transient-notice";

type Notify = (message: string) => void;

const NoticeContext = createContext<Notify>(() => {});

// How a dialog on the Raw materials page says what it did ("Purchase recorded"). Outside the workspace it says nothing.
export function useStockNotice(): Notify {
  return useContext(NoticeContext);
}

// The part without hooks: the dashboard's notice (glass, top centre, three seconds) above the page.
export function StockWorkspaceView({ notice, children }: { notice: { message: string; visible: boolean }; children: ReactNode }) {
  return (
    <div>
      <Notice message={notice.message} visible={notice.visible} tone="app" placement="top-center" />
      {children}
    </div>
  );
}

// Holds the notice for the whole Raw materials page, so the buttons above the tables and the buttons in the rows (which are in different
// places) can all use the same one. The tabs and tables are server components passed in as children.
export function StockWorkspace({ children }: { children: ReactNode }) {
  const notice = useTransientNotice();

  return (
    <NoticeContext.Provider value={notice.show}>
      <StockWorkspaceView notice={{ message: notice.message, visible: notice.visible }}>{children}</StockWorkspaceView>
    </NoticeContext.Provider>
  );
}
