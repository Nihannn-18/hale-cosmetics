"use client";

import { useState } from "react";

import { Notice } from "@/components/ui/notice";
import type { Toast } from "@/lib/cart-ui";
import { useCartUi } from "@/lib/use-cart-ui";

// The "Added to cart" notice of the v2 design: a glass pill at the top right, in for a few seconds and then away (see ui/notice.tsx).
// The words and the timing come from the cart's store; this only keeps the last words in the pill while it fades out.
export function CartToastView({ toast, fading = "" }: { toast: Toast | null; fading?: string }) {
  return <Notice message={toast?.message ?? fading} visible={Boolean(toast)} />;
}

export function CartToast() {
  const { toast } = useCartUi();
  // The words of the last notice stay in the pill while it fades away. (Set while drawing, the way React asks for a value that
  // follows another.)
  const [last, setLast] = useState("");
  if (toast && toast.message !== last) setLast(toast.message);

  return <CartToastView toast={toast} fading={last} />;
}
