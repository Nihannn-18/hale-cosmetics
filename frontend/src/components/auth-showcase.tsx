"use client";

import { useEffect, useState, type ComponentProps, type CSSProperties } from "react";

import { Photo } from "@/components/ui/photo";
import { SHOWCASES, SLIDE_MS, SLOGAN, cardFor, dotLabel, isHeld, nextIndex, slotsFrom, type CardIcon, type ShowcaseCard, type ShowcaseKind } from "@/lib/auth-showcase";
import type { PhotoSlot } from "@/lib/photos";

// The right-hand side of the customer's Log in and Create an account pages and of the owner's sign in (decided with the developer on
// 2026-11-23; docs/04): the shop's photographs in a slow slideshow, the shop's line large at the top, and three glass cards at the foot that
// say what the page's door is for. `kind` picks the photographs and the words: the customer's four photographs and what an account gives, the
// owner's three, darkened, and what the dashboard is for. Below 900 px of the page it is the banner above the form, with one card that
// changes with the photograph.
//
// How it keeps time: the pace is the progress line in the dot of the photograph on show, a CSS animation of 7 seconds. When it ends the
// slideshow moves on, so the line and the slideshow can never drift apart, and holding the slideshow is only pausing that animation
// (data-paused on the root). There is no pause button (the developer's choice): the slideshow holds while a mouse rests on it or the keyboard
// is on a dot, and reduced motion runs no animation, so the slideshow never moves on by itself and the first photograph stays.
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

function CardGlyph({ kind }: { kind: CardIcon }) {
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
  if (kind === "materials") {
    return (
      <svg {...ICON}>
        <path d="M9 3h6" />
        <path d="M10 3v5.5L5.2 17a2.5 2.5 0 0 0 2.2 3.5h9.2a2.5 2.5 0 0 0 2.2-3.5L14 8.5V3" />
        <path d="M7.8 14h8.4" />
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

function CardBody({ card }: { card: ShowcaseCard }) {
  return (
    <div className="flex items-center gap-3.5">
      <span aria-hidden="true" className="inline-flex size-10 flex-none items-center justify-center rounded-pill bg-paper/14 text-paper">
        <CardGlyph kind={card.icon} />
      </span>
      <span className="min-w-0">
        <span className="block text-[17px] font-medium leading-6 text-paper @max-[560px]/page:text-[16px]">{card.title}</span>
        <span className="block text-[14px] leading-5 text-paper/86">{card.line}</span>
      </span>
    </div>
  );
}

export type ShowcaseViewProps = {
  // Whose door it is: the customer's pages or the owner's sign in. It picks the cards and whether the photographs are darkened.
  kind: ShowcaseKind;
  slots: readonly PhotoSlot[];
  // The photograph on show.
  active: number;
  // How many of the photographs are in the page. The first is always; the rest come once the page has settled.
  loaded: number;
  // The slideshow is held: the visitor's pointer rests on it, or the keyboard is on a dot.
  held: boolean;
  onSelect: (index: number) => void;
  onProgressEnd: () => void;
  // What the wrapper listens for on the whole panel (the pointer resting, the keyboard arriving).
  root?: ComponentProps<"div">;
};

export function AuthShowcaseView({ kind, slots, active, loaded, held, onSelect, onProgressEnd, root }: ShowcaseViewProps) {
  const { cards, cardsLabel, darken } = SHOWCASES[kind];
  const phone = cardFor(cards, active);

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
      {darken ? <div aria-hidden="true" data-darken="" className="pointer-events-none absolute inset-0 bg-ink/40" /> : null}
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
        <CardBody card={phone} />
      </div>

      <ul aria-label={cardsLabel} className="absolute inset-x-12 bottom-[92px] flex flex-col gap-3 @max-[900px]/page:hidden">
        {cards.map((card, index) => (
          <li
            key={card.key}
            style={{ "--delay": `${CARD_DELAY_MS + index * CARD_STEP_MS}ms` } as CSSProperties}
            className={`enter-in glass-photo w-[400px] rounded-glass px-5 py-4 ${CASCADE[index]}`}
          >
            <CardBody card={card} />
          </li>
        ))}
      </ul>

      <div
        role="group"
        aria-label="Choose a photograph"
        className="absolute bottom-6 left-10 flex items-center gap-1 @max-[900px]/page:bottom-2 @max-[900px]/page:left-3"
      >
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

export function AuthShowcase({ kind = "customer", first = 0 }: { kind?: ShowcaseKind; first?: number }) {
  const { slots: all } = SHOWCASES[kind];
  const slots = slotsFrom(first, all);
  const [active, setActive] = useState(0);
  const [loaded, setLoaded] = useState(1);
  const [pointer, setPointer] = useState(false);
  const [keyboard, setKeyboard] = useState(false);

  // The page opens on one photograph. Once it has settled the others are fetched, long before the first one is due to change.
  useEffect(() => {
    const timer = window.setTimeout(() => setLoaded(all.length), 1500);
    return () => window.clearTimeout(timer);
  }, [all.length]);

  return (
    <AuthShowcaseView
      kind={kind}
      slots={slots}
      active={active}
      loaded={loaded}
      held={isHeld({ pointer, keyboard })}
      onSelect={(index) => {
        setLoaded(slots.length);
        setActive(index);
      }}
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
