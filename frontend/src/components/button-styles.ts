// Class strings for the three button looks in the designs. They are plain strings, not components,
// so they work on a <button>, a next/link <Link> and a plain <a> alike.
const base = "inline-flex items-center justify-center text-[12px] uppercase transition-colors duration-(--motion-micro) ease-hale";

// The dark button: "Go to the shop", "Request a consultation".
export const primaryButton = `${base} min-h-12 rounded-md bg-espresso-900 px-[26px] tracking-[0.16em] text-ivory hover:bg-espresso-800`;

// The dark button on the product page's "Add to cart": the same look with the design's wider padding (30px).
export const primaryButtonWide = `${base} min-h-12 rounded-md bg-espresso-900 px-[30px] tracking-[0.16em] text-ivory hover:bg-espresso-800 disabled:opacity-60`;

// The dark button in the dashboard: 44px high with the design's 20px sides ("Mark ready", "Confirm order").
export const dashboardButton = `${base} min-h-11 rounded-md bg-espresso-900 px-5 tracking-[0.14em] text-ivory hover:bg-espresso-800 disabled:opacity-60`;

// The outlined button: "Try again", "Clear filters".
export const outlineButton = `${base} min-h-11 rounded-md border border-espresso-900/30 px-5 tracking-[0.14em] hover:border-espresso-900/60 disabled:opacity-60`;

// The underlined text link: "Ask on WhatsApp".
export const textLink =
  "inline-flex min-h-12 items-center border-b border-espresso-900/25 px-1 text-[12px] uppercase tracking-[0.16em] transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900";

// The dark button across a whole form: "Sign in", "Create account".
export const formButton = `${base} min-h-[50px] w-full rounded-md bg-espresso-900 tracking-[0.16em] text-ivory hover:bg-espresso-800 disabled:opacity-60`;
