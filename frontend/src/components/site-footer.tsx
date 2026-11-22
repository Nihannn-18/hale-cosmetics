import Image from "next/image";
import Link from "next/link";

import { business } from "@/lib/business";
import type { BusinessDetails } from "@/lib/business-details";
import type { Category } from "@/lib/catalogue";
import { shopHref } from "@/lib/shop-filters";

// The footer of the v2 design (Public-v2-Landing-1440): graphite with white text, four columns (the logo and a line about the business,
// Shop, Hale, Talk to us) and a ruled line with the name and the owner's sign in. The columns are measured on the page, not the screen:
// four on a wide page, two on a narrower one, one on a phone. The email and the address appear only when the owner has set them.
const HEADING = "t-label text-paper/64";
const LINK = "link-draw inline-flex items-center text-[16px] text-paper focus-visible:focus-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11";

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <nav aria-label={title} className="min-w-0">
      <div className={HEADING}>{title}</div>
      <ul className="mt-4 flex flex-col gap-2.5">{children}</ul>
    </nav>
  );
}

export function SiteFooter({ categories, year, details }: { categories: Category[]; year: number; details: BusinessDetails }) {
  return (
    <footer className="bg-graphite pb-12 pt-22 font-ui text-paper">
      <div className="mx-auto max-w-content px-6">
        <div className="grid grid-cols-[2fr_1fr_1fr_1.4fr] gap-12 @max-[900px]/page:grid-cols-2 @max-[560px]/page:grid-cols-1">
          <div className="min-w-0">
            <Image src="/logo-white.png" alt="Hale Cosmetics" width={368} height={138} className="h-[30px] w-auto" />
            <p className="mt-5 max-w-[300px] t-body text-paper/78">Skincare for everyday use, and aesthetic treatments by appointment.</p>
          </div>

          {categories.length > 0 ? (
            <Column title="Shop">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link href={shopHref({ category: category.id })} className={LINK}>
                    {category.name}
                  </Link>
                </li>
              ))}
            </Column>
          ) : null}

          <Column title="Hale">
            <li>
              <Link href="/treatments" className={LINK}>
                Treatments
              </Link>
            </li>
            <li>
              <Link href="/consultation" className={LINK}>
                Consultation
              </Link>
            </li>
            <li>
              <Link href="/track" className={LINK}>
                Track an order
              </Link>
            </li>
          </Column>

          <div className="min-w-0">
            <div className={HEADING}>Talk to us</div>
            <div className="mt-4 flex flex-col gap-2.5">
              <span className="text-[20px] font-light leading-7">{business.phone}</span>
              <a href={business.whatsappUrl} className={LINK}>
                Message on WhatsApp
              </a>
              {details.email ? (
                <a href={`mailto:${details.email}`} className={LINK}>
                  {details.email}
                </a>
              ) : null}
              {details.addressLines.length > 0 ? (
                <address className="text-[16px] not-italic leading-[26px] text-paper/64">
                  {details.addressLines.map((line) => (
                    <div key={line}>{line}</div>
                  ))}
                </address>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-6 border-t border-paper/16 pt-6 text-[14px] text-paper/64">
          <span>
            © {year} {business.name}
          </span>
          {/* No public page links to the owner's sign in, so every page's footer does. */}
          <Link href="/admin/login" className="link-draw inline-flex items-center focus-visible:focus-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11">
            Owner sign in
          </Link>
        </div>
      </div>
    </footer>
  );
}
