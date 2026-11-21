"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import { SavedNotice } from "@/components/form-controls";

type Notify = (message: string) => void;

const NoticeContext = createContext<Notify>(() => {});

// How a dialog on the Raw materials page says what it did ("Purchase recorded"). Outside the workspace it says nothing.
export function useStockNotice(): Notify {
  return useContext(NoticeContext);
}

// The part without hooks: the notice (the design's dark toast) above the page.
export function StockWorkspaceView({ message, children }: { message: string | null; children: ReactNode }) {
  return (
    <div>
      {message ? <SavedNotice>{message}</SavedNotice> : null}
      {children}
    </div>
  );
}

// Holds the notice for the whole Raw materials page, so the buttons in the header and the edit buttons in the rows (which are in
// different places) can all use the same one. The tabs and tables are server components passed in as children.
export function StockWorkspace({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);

  return (
    <NoticeContext.Provider value={setMessage}>
      <StockWorkspaceView message={message}>{children}</StockWorkspaceView>
    </NoticeContext.Provider>
  );
}
