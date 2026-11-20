"use client";

import { useEffect, useRef } from "react";

import { startCountUp } from "@/lib/count-up";
import { formatPrice } from "@/lib/money";
import { whenVisible } from "@/lib/visible";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

// A price that counts up from nothing to the API's price when it first scrolls into view (the landing page's From the shop). What the
// server sends, and what anyone without scripts or with reduced motion sees, is the price itself. The text it ends on is always the
// API's, written by the shop's own formatter (rule R7). The numbers on the way are only the picture, and are written into the text
// that React made, so React's own later updates still reach it.
export function AnimatedPrice({ price, className }: { price: string; className?: string }) {
  const element = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = element.current;
    if (!node || window.matchMedia(REDUCED_MOTION).matches) return;

    let stopCounting = () => {};
    const stopWatching = whenVisible(node, () => {
      stopCounting = startCountUp({
        price,
        write: (text) => {
          if (node.firstChild) node.firstChild.nodeValue = text;
        },
        now: () => performance.now(),
        requestFrame: (callback) => requestAnimationFrame(callback),
        cancelFrame: (id) => cancelAnimationFrame(id),
      });
    });

    return () => {
      stopWatching();
      stopCounting();
      if (node.firstChild) node.firstChild.nodeValue = formatPrice(price);
    };
  }, [price]);

  return (
    <div ref={element} className={className}>
      {formatPrice(price)}
    </div>
  );
}
