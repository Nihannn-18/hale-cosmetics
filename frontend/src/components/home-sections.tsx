import Link from "next/link";

import { outlineButton, primaryButton, textLink } from "@/components/button-styles";
import { ProductCard } from "@/components/product-card";
import type { Product } from "@/lib/catalogue";
import { business } from "@/lib/business";

// The front door at "/". The designed landing page (3D hero, testimonials, visit us) is built at the end of the
// project; until then these four sections give every visitor the same few clear ways in. They use the design's
// own words where the design has them, and they claim nothing that is not built or confirmed.

const SECTION = "mt-[clamp(48px,7vw,96px)]";

export function HomeHero() {
  return (
    <section>
      <h1 className="max-w-[14ch] font-display text-[length:clamp(40px,6.4vw,72px)] font-light leading-[1.1]">
        Elevating your natural beauty.
      </h1>
      <p className="mt-6 max-w-[46ch] text-lead text-espresso-900/74">
        Advanced, personalized aesthetic treatments and expert skincare.
      </p>
      <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link href="/shop" className={primaryButton}>
          Shop skincare
        </Link>
        <Link href="/treatments" className={outlineButton}>
          View treatments
        </Link>
      </div>
    </section>
  );
}

// Two kinds of person sign in here, so the two doors are named. The shop is the one primary action on the page,
// so neither door is a dark button.
export function SignInChoices() {
  return (
    <section aria-labelledby="sign-in-heading" className={SECTION}>
      <h2 id="sign-in-heading" className="font-display text-h2">
        Sign in
      </h2>
      <div className="mt-6 grid gap-[clamp(16px,2vw,28px)] md:grid-cols-2">
        <div className="rounded-md border border-hairline p-7">
          <h3 className="font-display text-[26px]">Customers</h3>
          <p className="mt-3 max-w-[44ch] text-[15px] leading-[1.7] text-espresso-900/68">
            An account is optional. With one you can see your orders and, once your consultation is done, request
            treatments.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href="/account/login" className={outlineButton}>
              Log in
            </Link>
            <Link href="/account/register" className={textLink}>
              Create an account
            </Link>
          </div>
        </div>
        <div className="rounded-md border border-hairline p-7">
          <h3 className="font-display text-[26px]">Owner and staff</h3>
          <p className="mt-3 max-w-[44ch] text-[15px] leading-[1.7] text-espresso-900/68">
            The dashboard for running the shop and the clinic. It needs the owner&apos;s login.
          </p>
          <div className="mt-6">
            <Link href="/admin/login" className={outlineButton}>
              Owner sign in
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

// Real products with real prices from the API (R7). If there are none to show, or the API is down, the whole
// section is left out: the front door never shows an error for something it does not depend on.
export function FeaturedProducts({ products }: { products: Product[] }) {
  if (products.length === 0) return null;

  return (
    <section aria-labelledby="featured-heading" className={SECTION}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id="featured-heading" className="font-display text-h2">
          From the shop
        </h2>
        <Link href="/shop" className={textLink}>
          See all products
        </Link>
      </div>
      <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-[clamp(18px,2.2vw,32px)]">
        {products.map((product) => (
          <li key={product.id} className="min-w-0">
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// Only the details the owner has confirmed: the phone number. The address, opening hours and email in the
// designs are placeholders, so they are not here until the owner gives the real ones.
export function HomeContact() {
  return (
    <section aria-labelledby="contact-heading" className={SECTION}>
      <h2 id="contact-heading" className="font-display text-h2">
        Questions about your skin?
      </h2>
      <p className="mt-3 text-[15px] leading-[1.7] text-espresso-900/68">
        Message us on WhatsApp or call {business.phone}.
      </p>
      <div className="mt-4">
        <a href={business.whatsappUrl} className={textLink}>
          Ask on WhatsApp
        </a>
      </div>
    </section>
  );
}
