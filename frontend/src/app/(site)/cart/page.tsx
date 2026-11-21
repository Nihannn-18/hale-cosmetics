import type { Metadata } from "next";

import { CartView } from "@/components/cart-view";

export const metadata: Metadata = { title: "Your cart" };

// The cart lives in the browser, so the page itself is the same for everyone; the cart view reads it after the page loads.
export default function CartPage() {
  return (
    <div>
      <h1 className="font-display text-[length:clamp(32px,4vw,52px)] font-light">Your cart</h1>
      <div className="mt-8">
        <CartView />
      </div>
    </div>
  );
}
