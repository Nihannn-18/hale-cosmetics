// The card-to-product morph (DS-v2-Pictures.dc.html, "Card to product"): the picture on the card the person pressed travels into the
// product page's picture (520 ms, the `product-morph` name in globals.css). The browser does the drawing (View Transitions); this decides
// whether to, and holds the transition until the product page is on screen. Anywhere it cannot (reduced motion, a browser without View
// Transitions, a click meant for a new tab) the link is simply followed.

type Click = { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean };
type Environment = { hasViewTransitions: boolean; reducedMotion: boolean };

export function canMorph(environment: Environment, click: Click): boolean {
  if (!environment.hasViewTransitions || environment.reducedMotion) return false;
  if (click.button !== 0) return false;
  return !(click.metaKey || click.ctrlKey || click.shiftKey || click.altKey);
}

// How long the old picture is held if the product page does not arrive (a slow or stopped network): the screen is never held longer.
const GIVE_UP_MS = 2000;

let arrived: (() => void) | null = null;

type Start = {
  push: (href: string) => void;
  startViewTransition: (update: () => Promise<void>) => unknown;
  // Marks the pressed card's picture with the morph's name, before the browser takes its picture of the old page.
  beforeSnapshot: () => void;
};

export function startMorphNavigation({ push, startViewTransition, beforeSnapshot }: Start, href: string): void {
  beforeSnapshot();
  startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(done, GIVE_UP_MS);
        function done() {
          clearTimeout(timer);
          arrived = null;
          resolve();
        }
        arrived = done;
        push(href);
      }),
  );
}

// Called by the product page once it is on screen: the transition can take its picture of the new page.
export function finishMorph(): void {
  arrived?.();
}
