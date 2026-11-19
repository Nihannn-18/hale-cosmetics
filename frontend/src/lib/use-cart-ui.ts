"use client";

import { useSyncExternalStore } from "react";

import { browserCartUi, type CartUiState } from "@/lib/cart-ui";

// On the server (and while the page hydrates) the drawer is closed and there is no notice.
const SERVER_STATE: CartUiState = { open: false, toast: null };

export function useCartUi(): CartUiState {
  const ui = browserCartUi();
  return useSyncExternalStore(ui.subscribe, ui.getSnapshot, () => SERVER_STATE);
}
