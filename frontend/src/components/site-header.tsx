"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { business } from "@/lib/business";
import { isNavActive, siteNav } from "@/lib/site-nav";

// The design shows the nav from 820px up and a menu button below that.
const WIDE = "(min-width: 820px)";

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);

  // The phone menu is a native <dialog>: the browser keeps the keyboard focus inside it, closes it on
  // Escape and makes the page behind it inert. React only has to open and close it.
  useEffect(() => {
    const dialog = menu.current;
    if (!dialog) return;
    if (menuOpen && !dialog.open) dialog.showModal();
    if (!menuOpen && dialog.open) dialog.close();
  }, [menuOpen]);

  // Stop the page behind the open menu from scrolling, and close the menu if the window grows wide enough for the nav.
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

  return (
    <header className="sticky top-0 z-60 border-b border-hairline bg-ivory/96 px-[clamp(18px,4vw,56px)] py-3">
      {/* min-h-11 is the height of the design's 44px icon buttons, so the header keeps its designed height. */}
      <div className="mx-auto flex min-h-11 max-w-content items-center justify-between gap-6">
        <Link href="/" className="flex items-center">
          <Image src="/logo.png" alt="HALE" width={366} height={135} className="h-[22px] w-auto" />
        </Link>

        <nav aria-label="Main" className="hidden gap-[30px] min-[820px]:flex">
          {siteNav.map((item) => {
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`border-b pb-[3px] text-label uppercase transition-colors duration-(--motion-micro) ease-hale ${
                  active
                    ? "border-champagne-500 text-espresso-900"
                    : "border-transparent text-espresso-900/60 hover:text-champagne-700"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* The design puts the Account and Cart icons here. The Cart joins with the cart (phase 3); until then its
            half of this slot stays empty so the nav stays where the design puts it. */}
        <div className="flex items-center gap-0.5 min-[820px]:w-[88px]">
          <Link
            href="/account"
            aria-label="Account"
            className="grid size-11 place-items-center transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-700"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
              <circle cx="12" cy="8.5" r="4" />
              <path d="M4.5 20c1.4-4 4.1-6 7.5-6s6.1 2 7.5 6" />
            </svg>
          </Link>
          <button
            type="button"
            aria-label="Menu"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className="grid size-11 place-items-center min-[820px]:hidden"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
              <path d="M3.5 8h17" />
              <path d="M3.5 16h17" />
            </svg>
          </button>
        </div>
      </div>

      <dialog
        ref={menu}
        aria-label="Menu"
        onClose={() => setMenuOpen(false)}
        className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none flex-col bg-ivory px-[clamp(20px,5vw,72px)] pb-11 pt-[22px] text-espresso-900 open:flex backdrop:bg-transparent"
      >
        <div className="flex h-[52px] items-center justify-between">
          <Image src="/logo.png" alt="HALE" width={366} height={135} className="h-[22px] w-auto" />
          <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="grid size-11 place-items-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
              <path d="M5.5 5.5l13 13" />
              <path d="M18.5 5.5l-13 13" />
            </svg>
          </button>
        </div>
        <nav aria-label="Main" className="mt-[52px] flex flex-col gap-[22px]">
          {siteNav.map((item, index) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isNavActive(pathname, item.href) ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
              style={{ transitionDelay: `${60 + index * 70}ms` }}
              className="font-display text-[38px] font-light transition-[opacity,translate] duration-(--motion-slow) ease-hale starting:translate-y-3 starting:opacity-0 motion-reduce:starting:translate-y-0"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto text-[13px] leading-[1.8] text-espresso-900/55">{business.phone}</div>
      </dialog>
    </header>
  );
}
