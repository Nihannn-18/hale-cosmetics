import { MAX_LINES, MAX_QUANTITY_PER_PRODUCT, type AddOutcome } from "@/lib/cart";

// What the cart's drawer and the "Added to cart" notice share: the header's bag icon opens the drawer, a product page or card
// adds something and shows the notice, and the drawer and the notice are drawn once for the whole site. This holds that state
// outside React (the same shape as the cart's own store: subscribe and getSnapshot, for useSyncExternalStore), so a button
// anywhere can reach them without passing anything down.

export type Toast = { id: number; message: string };
export type CartUiState = { open: boolean; toast: Toast | null };

// The design's notice stays about three seconds (3.0 on the public screens, 3.2 on the landing).
export const TOAST_MS = 3200;

// Timers are handed in so a test can run time by hand.
export type Timers = { set: (run: () => void, ms: number) => unknown; clear: (handle: unknown) => void };

const browserTimers: Timers = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export type CartUi = {
  subscribe(listener: () => void): () => void;
  getSnapshot(): CartUiState;
  openDrawer(): void;
  closeDrawer(): void;
  showToast(message: string): void;
  hideToast(): void;
};

export function createCartUi(timers: Timers = browserTimers): CartUi {
  const listeners = new Set<() => void>();
  let state: CartUiState = { open: false, toast: null };
  let nextId = 1;
  let hideTimer: unknown = null;

  // A new state object only when something really changed: React compares by identity.
  function set(next: CartUiState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  function forgetTimer() {
    if (hideTimer !== null) timers.clear(hideTimer);
    hideTimer = null;
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => state,
    openDrawer() {
      if (!state.open) set({ ...state, open: true });
    },
    closeDrawer() {
      if (state.open) set({ ...state, open: false });
    },
    showToast(message) {
      forgetTimer();
      set({ ...state, toast: { id: nextId++, message } });
      hideTimer = timers.set(() => {
        hideTimer = null;
        set({ ...state, toast: null });
      }, TOAST_MS);
    },
    hideToast() {
      forgetTimer();
      if (state.toast) set({ ...state, toast: null });
    },
  };
}

let shared: CartUi | null = null;

// The one the pages use. Only buttons and effects in the browser reach for it, and the server draws the drawer closed and no notice.
export function browserCartUi(): CartUi {
  shared ??= createCartUi();
  return shared;
}

export function addedMessage(productName: string): string {
  return `Added to cart — ${productName}`;
}

// What the notice says after Add to cart, for each way it can go (the product page keeps the two problems beside its button).
export function outcomeMessage(outcome: AddOutcome, productName: string): string {
  if (outcome === "added") return addedMessage(productName);
  if (outcome === "capped") return `Your cart has the most you can order of ${productName} (${MAX_QUANTITY_PER_PRODUCT}).`;
  return `Your cart is full (${MAX_LINES} different products). Remove one to add this.`;
}

type Click = { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean };

// A plain left click on the header's bag opens the drawer. Anything else (a middle click, Command or Control to open a new tab)
// is the browser's, and on the cart and checkout pages, which are the cart already, the link just goes where it says.
export function opensDrawer(click: Click, pathname: string): boolean {
  if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return false;
  return !/^\/(cart|checkout)(\/|$)/.test(pathname);
}
