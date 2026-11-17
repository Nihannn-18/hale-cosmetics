"use client";

import { CartContent, CartSkeleton } from "@/components/cart-content";
import { browserCartStore } from "@/lib/cart-store";
import { useCart } from "@/lib/use-cart";
import { useQuote } from "@/lib/use-quote";

// The cart page's body. The cart comes from this browser, the prices from the API. The delivery fee is not asked for
// here: it depends on the delivery or collection choice made at checkout, so the page says "Calculated next".
export function CartView() {
  const cart = useCart();
  const { state, retry } = useQuote(cart, "COLLECTION");

  if (cart === null) return <CartSkeleton />;

  const store = browserCartStore();
  return (
    <CartContent
      cart={cart}
      quote={state}
      onQuantity={(productId, quantity) => store.setQuantity(productId, quantity)}
      onRemove={(productId) => store.remove(productId)}
      onRetry={retry}
    />
  );
}
