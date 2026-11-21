import Image from "next/image";
import Link from "next/link";

import type { Category } from "@/lib/catalogue";
import { business } from "@/lib/business";
import { shopHref } from "@/lib/shop-filters";

type FooterColumn = { title: string; links: { label: string; href: string }[] };

// The design's footer has a third column (shipping, terms, privacy, contact) and links to a consultation request.
// Those pages do not exist yet, so they are left out until they do.
export function SiteFooter({ categories, year }: { categories: Category[]; year: number }) {
  const columns: FooterColumn[] = [
    { title: "Shop", links: categories.map((category) => ({ label: category.name, href: shopHref({ category: category.id }) })) },
    {
      title: "Clinic",
      links: [
        { label: "Treatments", href: "/treatments" },
        { label: "Track an order", href: "/track" },
      ],
    },
  ].filter((column) => column.links.length > 0);

  return (
    <footer className="bg-espresso-900 px-[clamp(20px,5vw,72px)] pb-[34px] pt-[clamp(44px,6vw,84px)] text-on-espresso">
      <div className="mx-auto max-w-content">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(max(160px,21%),1fr))] gap-[clamp(28px,4vw,64px)]">
          <div className="min-w-0">
            <Image src="/logo-white.png" alt="HALE" width={368} height={138} className="h-6 w-auto" />
            <p className="mt-5 font-script text-[20px] text-champagne-300">Beauty inspired by real life</p>
          </div>
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title} className="min-w-0">
              <div className="text-label uppercase text-on-espresso/60">{column.title}</div>
              <ul className="mt-4 flex flex-col gap-[11px]">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="inline-flex items-center text-[14px] pointer-coarse:min-h-11 pointer-coarse:min-w-11 text-on-espresso/78 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-300"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-[clamp(36px,5vw,68px)] flex flex-wrap justify-between gap-5 border-t border-on-espresso/15 pt-5 text-[12px] text-on-espresso/60">
          <span>
            © {year} {business.name}
          </span>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span>{business.phone}</span>
            {/* No public page links to the owner's sign in, so every page's footer does. */}
            <Link
              href="/admin/login"
              className="inline-flex min-h-6 items-center pointer-coarse:min-h-11 pointer-coarse:min-w-11 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-300"
            >
              Owner sign in
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
