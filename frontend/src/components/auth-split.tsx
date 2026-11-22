import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { Photo } from "@/components/ui/photo";

// The frame of the customer's log in and create-an-account pages (Public-v2-SignIn): the form on the left, on white, with the logo above it,
// and a photograph on the right with a line of words in dark glass at its foot. Below 900 px of the page the photograph becomes a short
// banner above the form, with the same words (only one of the two is ever shown, so the words are heard once). On a wide page the form
// comes before the photograph, so a screen reader and the Tab key reach it first. The photograph is the landing page's (a stand-in); the
// words are the board's.
export function AuthSplit({ title, sub, caption, children }: { title: string; sub?: string; caption: string; children: ReactNode }) {
  return (
    <main className="grid min-h-[760px] grid-cols-2 @max-[900px]/page:min-h-0 @max-[900px]/page:grid-cols-1">
      <div className="flex flex-col justify-center bg-paper px-6 pb-[72px] pt-14">
        <div className="relative -mx-6 -mt-3 mb-9 h-[190px] overflow-hidden @min-[900px]/page:hidden">
          <Photo slot="hero" decorative sizes="100vw" />
          <div aria-hidden="true" className="absolute inset-0 bg-ink/30" />
          <p className="glass-photo absolute inset-x-6 bottom-5 rounded-glass px-[18px] py-3.5 text-[14px] font-medium leading-5">{caption}</p>
        </div>

        <div className="mx-auto w-full max-w-[420px]">
          <Link href="/" aria-label="Hale Cosmetics, home" className="inline-flex items-center focus-visible:focus-ring pointer-coarse:min-h-11">
            <Image src="/logo.png" alt="Hale Cosmetics" width={366} height={135} priority className="h-[26px] w-auto" />
          </Link>
          <h1 className="mt-10 text-[length:clamp(32px,3.4vw,44px)] font-medium leading-[1.16] tracking-[-0.02em]">{title}</h1>
          {sub ? <p className="mt-3 t-body text-ink-3">{sub}</p> : null}
          <div className="mt-[30px]">{children}</div>
        </div>
      </div>

      <div className="relative overflow-hidden bg-cream @max-[900px]/page:hidden">
        <Photo slot="hero" decorative sizes="50vw" />
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-transparent from-40% to-ink/35" />
        <p className="glass-photo absolute inset-x-10 bottom-10 rounded-glass px-7 py-[26px] text-[22px] font-light leading-8">{caption}</p>
      </div>
    </main>
  );
}
