import type { PhotoSlot } from "@/lib/photos";

// What the customer's Log in and Create an account pages show beside the form: a slow slideshow of the shop's own photographs, the
// shop's line over it, and three glass cards that say what an account is for. Decided with the developer on 2026-11-23, after the
// approved board (Public-v2-SignIn) drew one still photograph with one line of words; docs/04 records the change.
//
// Every word here is something the app really does: an account lists the customer's orders and bookings with their statuses (R2: a
// request is Requested until the owner confirms it), and a treatment request needs a consultation the owner recorded as suitable (R1).
// No number, price, review or promise is invented.

// The shop's line, the headline of the landing page.
export const SLOGAN = "Elevating your natural beauty with expert care";

// How long one photograph stays, the pace of the progress line under the cards. Calm: the cross-fade is 1.2 s and the picture drifts
// outwards by 5 percent while it is shown.
export const SLIDE_MS = 7000;
export const FADE_MS = 1200;

// The photographs, in the order they come. The close-up of a face, the consultation room and the amber dropper are left out on purpose
// (the developer's choice), so no slide is dominated by a face and the pictures stay calm behind the words.
export const SLIDE_SLOTS: readonly PhotoSlot[] = ["hero", "introMask", "treatmentFacial", "ctaFerns"];

export type Benefit = { key: "orders" | "treatments" | "bookings"; title: string; line: string };

export const BENEFITS: readonly Benefit[] = [
  { key: "orders", title: "Track your orders", line: "Follow each one from placed to completed." },
  { key: "treatments", title: "Request treatments", line: "Once your consultation is recorded as suitable." },
  { key: "bookings", title: "See every booking", line: "And whether it is confirmed yet." },
];

// A page that starts on another photograph: the order is the same, turned round to begin at `first`. Anything that is not a slide
// starts at the first.
export function slotsFrom(first: number): PhotoSlot[] {
  const count = SLIDE_SLOTS.length;
  const start = Number.isInteger(first) && first >= 0 && first < count ? first : 0;
  return [...SLIDE_SLOTS.slice(start), ...SLIDE_SLOTS.slice(0, start)];
}

export function nextIndex(index: number, count: number): number {
  return (index + 1) % count;
}

// On a phone there is room for one card, so it changes with the photograph, going round the three.
export function benefitFor(index: number): Benefit {
  return BENEFITS[index % BENEFITS.length];
}

export function dotLabel(index: number, count: number): string {
  return `Show photograph ${index + 1} of ${count}`;
}

// The slideshow holds while the visitor is reading it: they paused it, their pointer rests on it, or the keyboard is on one of its
// controls.
export function isHeld({ user, pointer, keyboard }: { user: boolean; pointer: boolean; keyboard: boolean }): boolean {
  return user || pointer || keyboard;
}
