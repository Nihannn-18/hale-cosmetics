import type { PhotoSlot } from "@/lib/photos";

// What the Log in, Create an account and Owner sign in pages show beside the form: a slow slideshow of the shop's own photographs, the
// shop's line over it, and three glass cards that say what the page's door is for. Decided with the developer on 2026-11-23, after the
// approved boards (Public-v2-SignIn, Admin-v2-SignIn) drew one still photograph; docs/04 records the change. The customer's pages came
// first, the owner's sign in followed the same day with its own photographs and words.
//
// Every word here is something the app really does: an account lists the customer's orders and bookings with their statuses (R2: a
// request is Requested until the owner confirms it), a treatment request needs a consultation the owner recorded as suitable (R1), and
// the dashboard is where the owner confirms, handles and watches. No number, price or promise is invented, and nothing private is shown
// before sign in (no live figures).

// The shop's line, the headline of the landing page. It is the same on every page.
export const SLOGAN = "Elevating your natural beauty with expert care";

// How long one photograph stays, the pace of the progress line in its dot. Calm: the cross-fade is 1.2 s and the picture drifts
// outwards by 5 percent while it is shown.
export const SLIDE_MS = 7000;
export const FADE_MS = 1200;

export type ShowcaseKind = "customer" | "owner";
export type CardIcon = "orders" | "treatments" | "bookings" | "materials";
export type ShowcaseCard = { key: string; icon: CardIcon; title: string; line: string };

// The customer's photographs, in the order they come. The close-up of a face, the consultation room and the amber dropper are left out
// on purpose (the developer's choice), so no slide is dominated by a face and the pictures stay calm behind the words.
export const SLIDE_SLOTS: readonly PhotoSlot[] = ["hero", "introMask", "treatmentFacial", "ctaFerns"];

// The owner's: the ferns first (the owner's sign in has always been over them), then the leaf-shadow wall and the facial, all darkened.
export const OWNER_SLIDE_SLOTS: readonly PhotoSlot[] = ["ctaFerns", "hero", "treatmentFacial"];

export const BENEFITS: readonly ShowcaseCard[] = [
  { key: "orders", icon: "orders", title: "Track your orders", line: "Follow each one from placed to completed." },
  { key: "treatments", icon: "treatments", title: "Request treatments", line: "Once your consultation is recorded as suitable." },
  { key: "bookings", icon: "bookings", title: "See every booking", line: "And whether it is confirmed yet." },
];

export const OWNER_CARDS: readonly ShowcaseCard[] = [
  { key: "appointments", icon: "bookings", title: "Confirm appointments", line: "Requests wait for you until you press Confirm." },
  { key: "orders", icon: "orders", title: "Handle orders and invoices", line: "From placed to paid, in one place." },
  { key: "materials", icon: "materials", title: "Watch your raw materials", line: "See what is running low." },
];

export const SHOWCASES: Record<ShowcaseKind, { slots: readonly PhotoSlot[]; cards: readonly ShowcaseCard[]; cardsLabel: string; darken: boolean }> = {
  customer: { slots: SLIDE_SLOTS, cards: BENEFITS, cardsLabel: "What an account gives you", darken: false },
  // The owner's photographs are darkened under their words, to match the dark form beside them.
  owner: { slots: OWNER_SLIDE_SLOTS, cards: OWNER_CARDS, cardsLabel: "What the dashboard is for", darken: true },
};

// A page that starts on another photograph: the order is the same, turned round to begin at `first`. Anything that is not a slide
// starts at the first.
export function slotsFrom(first: number, slots: readonly PhotoSlot[] = SLIDE_SLOTS): PhotoSlot[] {
  const count = slots.length;
  const start = Number.isInteger(first) && first >= 0 && first < count ? first : 0;
  return [...slots.slice(start), ...slots.slice(0, start)];
}

export function nextIndex(index: number, count: number): number {
  return (index + 1) % count;
}

// On a phone there is room for one card, so it changes with the photograph, going round the three.
export function cardFor(cards: readonly ShowcaseCard[], index: number): ShowcaseCard {
  return cards[index % cards.length];
}

export function dotLabel(index: number, count: number): string {
  return `Show photograph ${index + 1} of ${count}`;
}

// The slideshow holds while the visitor is reading it: their pointer rests on it, or the keyboard is on one of its dots. There is no
// pause button (the developer's choice, 2026-11-23): reduced motion runs no animation at all, so nothing moves for anyone who asked for that.
export function isHeld({ pointer, keyboard }: { pointer: boolean; keyboard: boolean }): boolean {
  return pointer || keyboard;
}
