"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";

import { CartLink } from "@/components/cart-link";
import { business } from "@/lib/business";
import { nextNavState, type NavState } from "@/lib/nav-scroll";
import { isNavActive, siteNav } from "@/lib/site-nav";

// The navigation pill and the phone menu of the v2 design (Public-v2-Landing-1440 and -390): a floating pill of dark glass with the white
// logo, the links, the account and the cart. 72 px high on a desktop and 60 px on a phone; it condenses once the page has scrolled,
// slides away when the person scrolls down and comes back when they scroll up, and carries a progress line along its bottom edge. The
// links show from 900 px up; below that a menu button opens a full-height glass sheet. The view is the part without hooks, so it can
// be tested; the cart is a slot because it needs the cart's own hooks.
const WIDE = "(min-width: 900px)";
const REDUCED = "(prefers-reduced-motion: reduce)";

type ViewProps = {
  pathname: string;
  // There is a photograph behind the pill at the top of this page (the landing page), so it is the hero's lighter glass until the page
  // scrolls. Over any other page it is the denser glass, because white text on the lighter one fails AA over a white page.
  overPhoto?: boolean;
  scrolled: boolean;
  hidden: boolean;
  menuOpen: boolean;
  menuRef: RefObject<HTMLDialogElement | null>;
  cart: ReactNode;
  onOpenMenu: () => void;
  onCloseMenu: () => void;
};

const LOGO = <Image src="/logo-white.png" alt="Hale" width={368} height={138} className="h-6 w-auto" />;

export function SiteHeaderView({ pathname, overPhoto = false, scrolled, hidden, menuOpen, menuRef, cart, onOpenMenu, onCloseMenu }: ViewProps) {
  return (
    <header className="sticky top-4 z-50 h-0 font-ui min-[900px]:top-[22px]">
      <div className="mx-auto max-w-content px-4 min-[900px]:px-6">
        <div
          data-photo={overPhoto ? "true" : "false"}
          data-scrolled={scrolled ? "true" : "false"}
          className={`glass-nav relative flex h-[60px] items-center gap-6 overflow-hidden rounded-pill px-5 transition-[translate,height,background-color] duration-(--t-move) ease-hale min-[900px]:px-7 ${
            scrolled ? "min-[900px]:h-[60px]" : "min-[900px]:h-[72px]"
          } ${hidden ? "-translate-y-[140px]" : "translate-y-0"}`}
        >
          <Link href="/" aria-label="Hale Cosmetics, home" className="flex shrink-0 items-center focus-visible:focus-ring pointer-coarse:min-h-11">
            {LOGO}
          </Link>

          <nav aria-label="Main" className="hidden flex-1 justify-center gap-9 min-[900px]:flex">
            {siteNav.map((item) =>
              isNavActive(pathname, item.href) ? (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current="page"
                  className="relative px-0.5 py-2.5 text-[18px] font-medium text-paper focus-visible:focus-ring pointer-coarse:min-h-11"
                >
                  {item.label}
                  <span className="absolute inset-x-0 bottom-1 h-px bg-paper" />
                </Link>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  className="link-draw px-0.5 py-2.5 text-[18px] font-medium text-paper/82 focus-visible:focus-ring pointer-coarse:min-h-11"
                >
                  {item.label}
                </Link>
              ),
            )}
          </nav>

          <div className="ml-auto flex items-center gap-1 min-[900px]:ml-0">
            <Link
              href="/account"
              aria-label="Your account"
              className="size-11 shrink-0 items-center justify-center rounded-pill text-paper focus-visible:focus-ring hidden min-[900px]:inline-flex"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="8.5" r="4" />
                <path d="M4.5 20c1.4-4 4.1-6 7.5-6s6.1 2 7.5 6" />
              </svg>
            </Link>
            {cart}
            <button
              type="button"
              aria-label="Open the menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              onClick={onOpenMenu}
              className="press inline-flex size-11 shrink-0 items-center justify-center rounded-pill text-paper focus-visible:focus-ring min-[900px]:hidden"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                <path d="M4 8h16" />
                <path d="M4 16h16" />
              </svg>
            </button>
          </div>

          <span aria-hidden="true" className="scroll-progress absolute inset-x-0 bottom-0 h-0.5 bg-paper/90" />
        </div>
      </div>

      <dialog
        ref={menuRef}
        aria-label="Menu"
        onClose={onCloseMenu}
        className="glass-photo fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none flex-col rounded-none border-0 p-6 text-paper open:flex backdrop:bg-transparent"
      >
        <div className="flex h-[60px] items-center justify-between">
          <span className="flex items-center">{LOGO}</span>
          <button
            type="button"
            aria-label="Close the menu"
            onClick={onCloseMenu}
            className="press inline-flex size-11 items-center justify-center rounded-pill border border-paper/22 text-paper focus-visible:focus-ring"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6 18 18" />
              <path d="M18 6 6 18" />
            </svg>
          </button>
        </div>
        <nav aria-label="Main" className="mt-8 flex flex-col">
          {siteNav.map((item, index) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isNavActive(pathname, item.href) ? "page" : undefined}
              onClick={onCloseMenu}
              style={{ transitionDelay: `${60 + index * 70}ms` }}
              className="t-h1 border-b border-paper/16 py-3.5 text-paper transition-[opacity,translate] duration-(--motion-slow) ease-hale focus-visible:focus-ring starting:translate-y-3 starting:opacity-0 motion-reduce:starting:translate-y-0"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2.5 pt-6">
          <span className="text-[17px] text-paper/78">{business.phone}</span>
          <Link href="/admin/login" onClick={onCloseMenu} className="text-[15px] text-paper/64 focus-visible:focus-ring pointer-coarse:min-h-11">
            Owner sign in
          </Link>
        </div>
      </dialog>
    </header>
  );
}

export function SiteHeader({ overPhoto = false }: { overPhoto?: boolean }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [nav, setNav] = useState<NavState>({ scrolled: false, hidden: false });
  const menu = useRef<HTMLDialogElement>(null);
  const lastY = useRef(0);

  // The phone menu is a native <dialog>: the browser keeps the keyboard focus inside it, closes it on Escape and makes the page behind
  // it inert. React only has to open and close it.
  useEffect(() => {
    const dialog = menu.current;
    if (!dialog) return;
    if (menuOpen && !dialog.open) dialog.showModal();
    if (!menuOpen && dialog.open) dialog.close();
  }, [menuOpen]);

  // Stop the page behind the open menu from scrolling, and close the menu if the window grows wide enough for the links.
  useEffect(() => {
    if (!menuOpen) return;
    const wide = window.matchMedia(WIDE);
    const closeWhenWide = () => {
      if (wide.matches) setMenuOpen(false);
    };
    wide.addEventListener("change", closeWhenWide);
    document.body.style.overflow = "hidden";
    return () => {
      wide.removeEventListener("change", closeWhenWide);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  // The pill follows the page's scroll (it never hides for someone who has asked for reduced motion).
  useEffect(() => {
    const reduced = window.matchMedia(REDUCED);
    const onScroll = () => {
      const y = window.scrollY;
      setNav((state) => {
        const next = nextNavState(state, y, lastY.current, !reduced.matches);
        return next.scrolled === state.scrolled && next.hidden === state.hidden ? state : next;
      });
      lastY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <SiteHeaderView
      pathname={pathname}
      overPhoto={overPhoto}
      scrolled={nav.scrolled}
      hidden={nav.hidden}
      menuOpen={menuOpen}
      menuRef={menu}
      cart={<CartLink />}
      onOpenMenu={() => setMenuOpen(true)}
      onCloseMenu={() => setMenuOpen(false)}
    />
  );
}
