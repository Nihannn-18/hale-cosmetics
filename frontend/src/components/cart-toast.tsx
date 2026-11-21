"use client";

import { useState } from "react";

import type { Toast } from "@/lib/cart-ui";
import { useCartUi } from "@/lib/use-cart-ui";

// The design's notice, "Added to cart — Alpha Arbutin Serum": a dark box at the top right that fades and slides down into place for
// a few seconds and then away. Two parts: the box is for the eye (hidden from a screen reader, and it keeps its words while it fades
// out), and a hidden line that is always on the page is the polite announcement, so each new notice is read out once.
export function CartToastView({ toast, fading = "" }: { toast: Toast | null; fading?: string }) {
  return (
    <div className="pointer-events-none fixed right-[clamp(14px,4vw,32px)] top-[80px] z-110">
      <div
        aria-hidden="true"
        className={`rounded-md bg-espresso-900 px-[18px] py-[13px] text-[13px] text-ivory shadow-[0_12px_40px_rgb(42_36_32/0.1)] transition-[opacity,translate] duration-300 ease-hale motion-reduce:transition-none ${
          toast ? "translate-y-0 opacity-100" : "-translate-y-[10px] opacity-0"
        }`}
      >
        {toast?.message ?? fading}
      </div>
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {toast?.message}
      </p>
    </div>
  );
}

export function CartToast() {
  const { toast } = useCartUi();
  // The words of the last notice stay in the box while it fades away. (Set while drawing, the way React asks for a value that
  // follows another.)
  const [last, setLast] = useState("");
  if (toast && toast.message !== last) setLast(toast.message);

  return <CartToastView toast={toast} fading={last} />;
}
