import type { ReactNode } from "react";

import { ScenePanel } from "@/components/scene-panel";

// The frame for the customer's log in and create-an-account pages. They are not in the approved designs (which
// show only the owner's sign in), so this borrows the Landing hero's idea: the words on one side, a calm panel with
// the 3D bottle on the other. The form comes first in the page so a screen reader and the Tab key reach it first;
// on a phone the panel is moved above it as a short banner.
export function AuthSplit({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <div className="grid items-center gap-[clamp(28px,4vw,72px)] md:grid-cols-2">
      <div className="mx-auto w-full max-w-[400px]">
        <h1 className="font-display text-[length:clamp(34px,4.4vw,48px)] font-light">{title}</h1>
        {intro ? <p className="mt-3 text-[14px] leading-[1.7] text-espresso-900/60">{intro}</p> : null}
        <div className="mt-8">{children}</div>
      </div>
      <ScenePanel className="order-first md:order-last" />
    </div>
  );
}
