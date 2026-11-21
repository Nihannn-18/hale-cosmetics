"use client";

import { useSyncExternalStore } from "react";

import type { Cart } from "@/lib/cart";
import { browserCartStore, CART_STORAGE_KEY } from "@/lib/cart-store";

// Another tab saving the cart fires a "storage" event here, so every open tab shows the same cart.
function subscribe(listener: () => void): () => void {
  const store = browserCartStore();
  const stop = store.subscribe(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === CART_STORAGE_KEY) store.refresh();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    stop();
    window.removeEventListener("storage", onStorage);
  };
}

// The cart, or null while it is not known yet: on the server and while the page hydrates there is no browser storage to
// read. Pages draw a neutral loading state for null, so a person with a full cart never sees "Your cart is empty" flash.
export function useCart(): Cart | null {
  return useSyncExternalStore(subscribe, () => browserCartStore().getSnapshot(), () => null);
}
