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
      className="inline-flex h-11 shrink-0 items-center gap-2.5 rounded-pill pl-3 pr-1.5 text-[18px] font-medium text-paper focus-visible:focus-ring pointer-coarse:min-w-11"
    >
      <span className="hidden min-[900px]:inline">Cart</span>
      {/* A space between the word and the count, so the visible text ("Cart 1") is part of the name ("Cart, 1 item"). */}
      {" "}
      <span className="relative inline-flex">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 8h14l-1.1 12.1a2 2 0 0 1-2 1.9H8.1a2 2 0 0 1-2-1.9Z" />
          <path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8" />
        </svg>
        <span
          aria-hidden="true"
          className={`absolute -right-2 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-pill bg-paper px-[5px] text-[11px] font-semibold text-ink transition-opacity duration-(--t-state) ease-linear ${
            items > 0 ? "" : "opacity-0"
          }`}
        >
          {items > 0 ? (items > 99 ? "99+" : items) : ""}
        </span>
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
