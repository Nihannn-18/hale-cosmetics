import {
  addToCart,
  parseCart,
  removeLine,
  serialiseCart,
  setQuantity,
  toCartProduct,
  EMPTY_CART,
  type AddOutcome,
  type Cart,
  type CartProduct,
} from "@/lib/cart";
import type { Product } from "@/lib/catalogue";

// The part of localStorage the cart uses, so a test can hand in a stand-in.
export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// The key the cart is saved under in localStorage. The page also needs it to recognise another tab changing the cart.
export const CART_STORAGE_KEY = "hale-cart-v1";
const KEY = CART_STORAGE_KEY;

export type CartStore = {
  // The shape React's useSyncExternalStore wants: subscribe returns a way to stop, and getSnapshot must give back the very
  // same object until the cart really changes.
  subscribe(listener: () => void): () => void;
  getSnapshot(): Cart;
  add(product: CartProduct, quantity: number): AddOutcome;
  setQuantity(productId: number, quantity: number): void;
  remove(productId: number): void;
  clear(): void;
  // Look at the saved cart again: another tab may have changed it.
  refresh(): void;
};

// One place that holds the cart, saves it and tells the page when it changes. If the browser will not give or take
// storage (a private window, a full disk, the server) the cart still works in memory for as long as the page is open.
export function createCartStore(storage: StorageLike | null): CartStore {
  const listeners = new Set<() => void>();
  let savedText: string | null = read();
  let cart: Cart = parseCart(savedText);

  function read(): string | null {
    try {
      return storage?.getItem(KEY) ?? null;
    } catch {
      return null;
    }
  }

  function write(next: Cart) {
    try {
      if (next.lines.length === 0) {
        storage?.removeItem(KEY);
        savedText = null;
      } else {
        savedText = serialiseCart(next);
        storage?.setItem(KEY, savedText);
      }
    } catch {
      // Not saved. The cart is still right in memory.
    }
  }

  function notify() {
    listeners.forEach((listener) => listener());
  }

  // Everything that changes the cart goes through here: a change that leaves the very same cart does nothing at all.
  function change(next: Cart) {
    if (next === cart) return;
    cart = next;
    write(next);
    notify();
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => cart,
    add(product, quantity) {
      const result = addToCart(cart, product, quantity);
      change(result.cart);
      return result.outcome;
    },
    setQuantity: (productId, quantity) => change(setQuantity(cart, productId, quantity)),
    remove: (productId) => change(removeLine(cart, productId)),
    clear: () => change(EMPTY_CART),
    refresh() {
      const text = read();
      if (text === savedText) return;
      savedText = text;
      cart = parseCart(text);
      notify();
    },
  };
}

// What a product page does: put the product in the cart in the quantity chosen. Only the display fields go in, never the
// price (see toCartProduct), and the answer says how it went.
export function addProduct(store: CartStore, product: Product, quantity: number): AddOutcome {
  return store.add(toCartProduct(product), quantity);
}

function browserStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

let shared: CartStore | undefined;

// The cart of this browser tab's page, created the first time it is asked for. On the server there is no browser
// storage, so what comes back there is a store that is never changed and never saved.
export function browserCartStore(): CartStore {
  if (!shared) {
    shared = createCartStore(typeof window === "undefined" ? null : browserStorage());
  }
  return shared;
}
