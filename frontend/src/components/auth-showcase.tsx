"use client";

import { useEffect, useState, type ComponentProps, type CSSProperties } from "react";

import { Photo } from "@/components/ui/photo";
import { BENEFITS, SLIDE_MS, SLOGAN, benefitFor, dotLabel, isHeld, nextIndex, slotsFrom, type Benefit } from "@/lib/auth-showcase";
import type { PhotoSlot } from "@/lib/photos";

// The right-hand side of the customer's Log in and Create an account pages (decided with the developer on 2026-11-23; docs/04): the shop's
// photographs in a slow slideshow, the shop's line large at the top, and three glass cards at the foot that say what an account is for.
// Below 900 px of the page it is the banner above the form, with one card that changes with the photograph.
//
// How it keeps time: the pace is the progress line in the dot of the photograph on show, a CSS animation of 7 seconds. When it ends the
// slideshow moves on, so the line and the slideshow can never drift apart, and holding the slideshow is only pausing that animation
// (data-paused on the root). Reduced motion runs no animation, so the slideshow never moves on by itself and the first photograph stays.
// Without scripts the first photograph and every word are there; only the picture's drift and the moving on need them. No photograph is
// preloaded or marked eager: next/image then adds a preload link, which in the measurement added 32 and 99 KB of pictures to the two pages, so
// the first photograph is left to the browser's own loading (it is in view, so it comes at once). In development Next warns that it is the
// largest paint; that warning does not appear in a build.

// The cards' entrance: one after another, 250 ms apart, after the line has come in.
const CARD_DELAY_MS = 700;
const CARD_STEP_MS = 250;
// The cards sit in a gentle cascade, so they read as floating, and each is as wide as the panel leaves it after its own indent, so the
// last one never runs past the edge on a narrow panel. Written whole because Tailwind reads the source as text.
const CASCADE = ["max-w-full", "ml-8 max-w-[calc(100%-2rem)]", "ml-16 max-w-[calc(100%-4rem)]"];

const ICON = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

function BenefitIcon({ kind }: { kind: Benefit["key"] }) {
  if (kind === "orders") {
    return (
      <svg {...ICON}>
        <path d="M12 3 4 7.2v9.6L12 21l8-4.2V7.2L12 3Z" />
        <path d="M4 7.2 12 11.5l8-4.3" />
        <path d="M12 11.5V21" />
      </svg>
    );
  }
  if (kind === "treatments") {
    return (
      <svg {...ICON}>
        <path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.3l-1.9-5.5L4.5 10.9 10.1 9 12 3.5Z" />
        <path d="M19 17.5v3" />
        <path d="M17.5 19h3" />
      </svg>
    );
  }
  return (
    <svg {...ICON}>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
      <path d="M4 10h16" />
      <path d="M8.5 3.5v4" />
      <path d="M15.5 3.5v4" />
      <path d="m9.2 15 2 2 3.8-3.8" />
    </svg>
  );
}

function BenefitBody({ benefit }: { benefit: Benefit }) {
  return (
    <div className="flex items-center gap-3.5">
      <span aria-hidden="true" className="inline-flex size-10 flex-none items-center justify-center rounded-pill bg-paper/14 text-paper">
        <BenefitIcon kind={benefit.key} />
      </span>
      <span className="min-w-0">
        <span className="block text-[17px] font-medium leading-6 text-paper @max-[560px]/page:text-[16px]">{benefit.title}</span>
        <span className="block text-[14px] leading-5 text-paper/86">{benefit.line}</span>
      </span>
    </div>
  );
}

export type ShowcaseViewProps = {
  slots: readonly PhotoSlot[];
  // The photograph on show.
  active: number;
  // How many of the photographs are in the page. The first is always; the rest come once the page has settled.
  loaded: number;
  // The slideshow is held: the visitor paused it, their pointer rests on it, or the keyboard is on a control.
  held: boolean;
  userPaused: boolean;
  onSelect: (index: number) => void;
  onTogglePause: () => void;
  onProgressEnd: () => void;
  // What the wrapper listens for on the whole panel (the pointer resting, the keyboard arriving).
  root?: ComponentProps<"div">;
};

export function AuthShowcaseView({ slots, active, loaded, held, userPaused, onSelect, onTogglePause, onProgressEnd, root }: ShowcaseViewProps) {
  const phone = benefitFor(active);

  return (
    <div
      {...root}
      data-paused={held ? "" : undefined}
      style={{ "--showcase-ms": `${SLIDE_MS}ms` } as CSSProperties}
      className="relative isolate overflow-hidden bg-cream @max-[900px]/page:order-first @max-[900px]/page:h-[340px] @max-[560px]/page:h-[320px]"
    >
      <div aria-hidden="true" className="absolute inset-0">
        {slots.slice(0, loaded).map((slot, index) => (
          <div key={slot} data-slide={index} data-active={index === active ? "" : undefined} className="showcase-slide absolute inset-0">
            <Photo slot={slot} decorative sizes="(min-width: 900px) 50vw, 100vw" />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[58%] bg-linear-to-b from-ink/75 via-ink/55 to-transparent @max-[900px]/page:h-[78%]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[64%] bg-linear-to-t from-ink/60 via-ink/25 to-transparent" />

      <p
        style={{ "--delay": "200ms" } as CSSProperties}
        className="enter-in absolute left-12 right-12 top-12 max-w-[17em] text-balance text-[length:clamp(32px,3.3vw,48px)] font-light leading-[1.12] tracking-[-0.02em] text-paper @max-[900px]/page:left-6 @max-[900px]/page:right-6 @max-[900px]/page:top-6 @max-[900px]/page:text-[28px] @max-[560px]/page:text-[24px]"
      >
        {SLOGAN}
      </p>

      <div
        key={active}
        data-phone-card=""
        style={{ "--delay": "0ms" } as CSSProperties}
        className="enter-in glass-photo absolute inset-x-6 bottom-[58px] rounded-glass px-4 py-3 @min-[560px]/page:max-w-[420px] @min-[900px]/page:hidden"
      >
        <BenefitBody benefit={phone} />
      </div>

      <ul aria-label="What an account gives you" className="absolute inset-x-12 bottom-[92px] flex flex-col gap-3 @max-[900px]/page:hidden">
        {BENEFITS.map((benefit, index) => (
          <li
            key={benefit.key}
            style={{ "--delay": `${CARD_DELAY_MS + index * CARD_STEP_MS}ms` } as CSSProperties}
            className={`enter-in glass-photo w-[400px] rounded-glass px-5 py-4 ${CASCADE[index]}`}
          >
            <BenefitBody benefit={benefit} />
          </li>
        ))}
      </ul>

      <div
        role="group"
        aria-label="Slideshow controls"
        className="absolute bottom-6 left-12 flex items-center gap-1 @max-[900px]/page:bottom-2 @max-[900px]/page:left-3"
      >
        <button
          type="button"
          aria-label={userPaused ? "Play the slideshow" : "Pause the slideshow"}
          onClick={onTogglePause}
          className="flex size-9 items-center justify-center rounded-pill text-paper/90 transition-colors duration-(--t-state) ease-linear hover:bg-paper/16 hover:text-paper focus-visible:focus-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {userPaused ? <path d="M8 5.5v13l11-6.5-11-6.5Z" /> : <path d="M7 5h3.5v14H7V5Zm6.5 0H17v14h-3.5V5Z" />}
          </svg>
        </button>
        {slots.map((slot, index) => (
          <button
            key={slot}
            type="button"
            aria-label={dotLabel(index, slots.length)}
            aria-current={index === active ? "true" : undefined}
            onClick={() => onSelect(index)}
            className="flex h-9 w-11 items-center justify-center focus-visible:focus-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11"
          >
            <span className="relative block h-0.5 w-8 overflow-hidden rounded-pill bg-paper/70">
              {index === active ? (
                <span
                  className="showcase-progress absolute inset-0 bg-paper"
                  onAnimationEnd={(event) => {
                    if (event.animationName === "hale-progress") onProgressEnd();
                  }}
                />
              ) : null}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function AuthShowcase({ first = 0 }: { first?: number }) {
  const slots = slotsFrom(first);
  const [active, setActive] = useState(0);
  const [loaded, setLoaded] = useState(1);
  const [userPaused, setUserPaused] = useState(false);
  const [pointer, setPointer] = useState(false);
  const [keyboard, setKeyboard] = useState(false);

  // The page opens on one photograph. Once it has settled the others are fetched, long before the first one is due to change.
  useEffect(() => {
    const count = slotsFrom(first).length;
    const timer = window.setTimeout(() => setLoaded(count), 1500);
    return () => window.clearTimeout(timer);
  }, [first]);

  return (
    <AuthShowcaseView
      slots={slots}
      active={active}
      loaded={loaded}
      held={isHeld({ user: userPaused, pointer, keyboard })}
      userPaused={userPaused}
      onSelect={(index) => {
        setLoaded(slots.length);
        setActive(index);
      }}
      onTogglePause={() => setUserPaused((paused) => !paused)}
      onProgressEnd={() => setActive((index) => nextIndex(index, slots.length))}
      root={{
        // A finger is not "resting" on the panel; only a mouse or pen holds it.
        onPointerEnter: (event) => setPointer(event.pointerType !== "touch"),
        onPointerLeave: () => setPointer(false),
        // The keyboard holds it, a mouse click on a dot does not.
        onFocus: (event) => setKeyboard(event.target.matches(":focus-visible")),
        onBlur: (event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setKeyboard(false);
        },
      }}
    />
  );
}
