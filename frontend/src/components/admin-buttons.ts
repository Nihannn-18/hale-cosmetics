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

// The button at the right of a list's filter row (Admin-v2-Catalogue, "Add a product"): an ink pill 38 px high.
export const ADD_BUTTON =
  "press inline-flex h-quiet items-center justify-center rounded-pill bg-ink px-[18px] text-[14px] font-medium text-paper transition-colors duration-(--t-state) ease-linear hover:bg-graphite focus-visible:focus-ring pointer-coarse:min-h-11";

// The two buttons at the foot of a form (Admin-v2-Catalogue): "Save changes" fills the row, Cancel is white with a hairline; both 44 px.
export const FORM_SAVE =
  "press inline-flex h-action flex-1 items-center justify-center rounded-pill bg-ink text-[15px] font-medium text-paper transition-colors duration-(--t-state) ease-linear hover:bg-graphite focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-60";
export const FORM_CANCEL =
  "press inline-flex h-action shrink-0 items-center justify-center rounded-pill border border-line-1 bg-paper px-5 text-[15px] font-medium text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring";

// The button in a list's row (the quick actions decided with the developer on 2026-11-23): the same ink pill as "Add a product", smaller, 32 px
// (44 on a touch screen), with the words of the card's own button. `relative z-10` lifts it over the row's stretched link, so pressing it does
// the action and pressing anywhere else on the row opens the record.
export const ROW_BUTTON =
  "press relative z-10 inline-flex h-8 items-center justify-center whitespace-nowrap rounded-pill bg-ink px-3.5 text-[13px] font-medium text-paper transition-colors duration-(--t-state) ease-linear hover:bg-graphite focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-60 pointer-coarse:min-h-11";

// The quiet twin of ROW_BUTTON, for a change that is not the row's main step (marking a product out of stock): white with a hairline that turns ink
// when the pointer is on it.
export const ROW_BUTTON_QUIET =
  "press relative z-10 inline-flex h-8 items-center justify-center whitespace-nowrap rounded-pill border border-line-1 bg-paper px-3.5 text-[13px] font-medium text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring disabled:cursor-not-allowed disabled:opacity-60 pointer-coarse:min-h-11";

