import { formatPrice } from "@/lib/money";

// The landing page's prices count up from nothing to the API's price when they scroll into view (Hale Landing.dc.html: 900 ms,
// value = 1 - (1 - p)^4 of the way). It is only the picture. The text the person is left with is the API's own price, written by
// the same formatter as everywhere else and never worked out here, so no price can be rounded or changed by the animation (rule R7).
export const COUNT_UP_MS = 900;

export function easeOutQuart(progress: number): number {
  return 1 - Math.pow(1 - progress, 4);
}

// What the price says `elapsedMs` after it started counting. Part way through it is a whole number of rupees (cents wait for the end).
export function countUpText(price: string, elapsedMs: number): string {
  const exact = formatPrice(price); // refuses text that is not a price
  if (elapsedMs >= COUNT_UP_MS) return exact;

  const whole = Number(price.split(".")[0]);
  const progress = Math.max(0, elapsedMs) / COUNT_UP_MS;
  return formatPrice(String(Math.round(whole * easeOutQuart(progress))));
}

type CountUp = {
  price: string;
  write: (text: string) => void;
  now: () => number;
  requestFrame: (callback: (time: number) => void) => number;
  cancelFrame: (id: number) => void;
};

// Runs the count: the first text is written at once (so the full price is never on screen at the moment it starts to count), then one
// per frame, and the last one is the API's own text. Returns the function that stops it. The clock and the frames are passed in so a
// test can drive them.
export function startCountUp({ price, write, now, requestFrame, cancelFrame }: CountUp): () => void {
  const started = now();
  let frame = 0;
  let cancelled = false;

  write(countUpText(price, 0));

  const step = (time: number) => {
    if (cancelled) return;
    const elapsed = time - started;
    write(countUpText(price, elapsed));
    if (elapsed < COUNT_UP_MS) frame = requestFrame(step);
  };
  frame = requestFrame(step);

  return () => {
    cancelled = true;
    cancelFrame(frame);
  };
}
