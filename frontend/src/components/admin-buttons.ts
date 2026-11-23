// The buttons of the dashboard's cards (Admin-v2-Core). Plain strings, written out whole so Tailwind finds each class, so they work on a
// <button>, a next/link <Link> and a plain <a> alike.
const MOVE =
  "press h-action w-full rounded-pill px-[18px] text-left text-[15px] font-medium focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-60";

// The moves in "What you can do": full width, 44 px, the words at the left. The first move of a status is dark; every other is white with a
// hairline that turns ink when the pointer is on it.
export const MOVE_BUTTON = {
  primary: `${MOVE} bg-ink text-paper hover:bg-graphite`,
  plain: `${MOVE} border border-line-1 bg-paper text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink`,
} as const;

// The two buttons on a customer's card (Message on WhatsApp, Open the customer): 44 px, centred, with an ink line or a hairline.
export const SIDE_BUTTON =
  "press inline-flex h-action w-full items-center justify-center gap-[9px] rounded-pill border bg-paper text-[14px] font-medium text-ink transition-colors duration-(--t-state) ease-linear focus-visible:focus-ring";
