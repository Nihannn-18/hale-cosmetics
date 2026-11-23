import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { AuthShowcase } from "@/components/auth-showcase";

// The frame of the customer's log in and create-an-account pages: the form on the left, on white, with the logo above it, and on the right
// the showcase (components/auth-showcase.tsx), a slow slideshow of the shop's photographs with the shop's line and three glass cards. It
// replaced the approved board's one still photograph with one line (Public-v2-SignIn) on 2026-11-23, at the developer's wish; docs/04
// records it. Below 900 px of the page the showcase is the banner above the form (it is the same element, brought to the top with
// `order`, so its photographs are fetched once). On a wide page the form comes before the showcase in the page, so a screen reader and
// the Tab key reach it first. The form's own words come in one after another, which reduced motion shows at once.
// `note` is a quiet line under the form (the log in's "a consultation does not need an account"); `first` is the photograph the page opens on.
function enter(delay: number): CSSProperties {
  return { "--delay": `${delay}ms` } as CSSProperties;
}

export function AuthSplit({ title, sub, note, first = 0, children }: { title: string; sub?: string; note?: string; first?: number; children: ReactNode }) {
  return (
    <main className="grid min-h-[max(760px,100dvh)] grid-cols-2 @max-[900px]/page:min-h-0 @max-[900px]/page:grid-cols-1">
      <div className="flex flex-col justify-center bg-paper px-6 pb-[72px] pt-14 @max-[900px]/page:pb-14 @max-[900px]/page:pt-10">
        <div className="mx-auto w-full max-w-[420px]">
          <div style={enter(0)} className="enter-in flex">
            <Link href="/" aria-label="Hale Cosmetics, home" className="inline-flex items-center focus-visible:focus-ring pointer-coarse:min-h-11">
              <Image src="/logo.png" alt="Hale Cosmetics" width={366} height={135} priority className="h-[26px] w-auto" />
            </Link>
          </div>
          <h1 style={enter(80)} className="enter-in mt-10 text-[length:clamp(32px,3.4vw,44px)] font-medium leading-[1.16] tracking-[-0.02em]">
            {title}
          </h1>
          {sub ? (
            <p style={enter(140)} className="enter-in mt-3 t-body text-ink-3">
              {sub}
            </p>
          ) : null}
          <div style={enter(200)} className="enter-in mt-[30px]">
            {children}
          </div>
          {note ? (
            <p style={enter(320)} className="enter-in mt-6 t-small text-ink-3">
              {note}
            </p>
          ) : null}
        </div>
      </div>

      <AuthShowcase first={first} />
    </main>
  );
}
