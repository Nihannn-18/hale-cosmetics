import type { AddOutcome } from "@/lib/cart";
import { addProduct, type CartStore } from "@/lib/cart-store";
import { addedMessage, outcomeMessage, type CartUi } from "@/lib/cart-ui";
import type { Product } from "@/lib/catalogue";

// What Add to cart on a card does: put one of the product in the cart, then say how it went in the notice at the top right
// (the design's "Added to cart — Alpha Arbutin Serum", or why it could not go in). Only the display fields go into the cart, never
// a price (rule R7); the drawer asks the API what everything costs.
export function addAndAnnounce(store: CartStore, ui: CartUi, product: Product, quantity: number): AddOutcome {
  const outcome = addProduct(store, product, quantity);
  ui.showToast(outcomeMessage(outcome, product.name));
  return outcome;
}

// What Add to cart on a product page does: the same, but only a product that went in is answered by the notice. The two problems
// (the most of one product, a full cart) are written beside the button, where the person is looking, so the notice stays quiet.
export function addFromProductPage(store: CartStore, ui: CartUi, product: Product, quantity: number): AddOutcome {
  const outcome = addProduct(store, product, quantity);
  if (outcome === "added") ui.showToast(addedMessage(product.name));
  return outcome;
}
