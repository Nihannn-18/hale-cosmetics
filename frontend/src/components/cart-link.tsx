"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";

import { countItems } from "@/lib/cart";
import { browserCartUi, opensDrawer } from "@/lib/cart-ui";
import { useCart } from "@/lib/use-cart";

// The bag in the header, with the number of items on it. count is null until the page has read the cart. It is a link to the cart page
// (for a browser that does not run the page's scripts, and to open in a new tab); a plain click opens the cart drawer instead, when
// there is one on this page (drawer) and onOpen is given.
export function CartIcon({ count, drawer = false, onOpen }: { count: number | null; drawer?: boolean; onOpen?: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  const items = count ?? 0;
  const label = items > 0 ? `Cart, ${items} ${items === 1 ? "item" : "items"}` : "Cart";

  return (
    <Link
      href="/cart"
      aria-label={label}
      aria-haspopup={drawer ? "dialog" : undefined}
      onClick={onOpen}
      className="relative grid size-11 place-items-center transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
        <path d="M5 7.5h14l-1.1 12.2a1.4 1.4 0 0 1-1.4 1.3H7.5a1.4 1.4 0 0 1-1.4-1.3Z" />
        <path d="M8.8 7.5V6a3.2 3.2 0 0 1 6.4 0v1.5" />
      </svg>
      <span
        aria-hidden="true"
        className={`absolute right-[5px] top-[6px] grid h-[15px] min-w-[15px] place-items-center rounded-full bg-champagne-500 px-1 text-[9px] text-espresso-900 transition-opacity duration-(--motion-slow) ease-hale ${
          items > 0 ? "" : "opacity-0"
        }`}
      >
        {items > 0 ? (items > 99 ? "99+" : items) : ""}
      </span>
    </Link>
  );
}

export function CartLink() {
  const cart = useCart();
  const pathname = usePathname();
  // The cart and checkout pages are the cart already, so there the bag just goes to the page.
  const drawer = !/^\/(cart|checkout)(\/|$)/.test(pathname);

  return (
    <CartIcon
      count={cart ? countItems(cart) : null}
      drawer={drawer}
      onOpen={(event) => {
        if (opensDrawer(event, pathname)) {
          event.preventDefault();
          browserCartUi().openDrawer();
        }
      }}
    />
  );
}
