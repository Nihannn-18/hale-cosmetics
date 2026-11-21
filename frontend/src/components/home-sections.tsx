import Link from "next/link";
import { Fragment, type ReactNode } from "react";

import { primaryButton, textLink } from "@/components/button-styles";
import { FeaturedProductCard } from "@/components/featured-product-card";
import { HeroStep } from "@/components/hero-step";
import { MagneticLink } from "@/components/magnetic-link";
import { Reveal } from "@/components/reveal";
import { ScenePanel } from "@/components/scene-panel";
import { business } from "@/lib/business";
import type { BusinessDetails } from "@/lib/business-details";
import type { Product, Service } from "@/lib/catalogue";
import { formatPrice } from "@/lib/money";
import { formatDuration } from "@/lib/services";

// The designed landing page at "/" (design/claude-design/Landing page with 3D splash/Hale Landing.dc.html), one component per
// section. The designs' placeholders are never written into a section: prices, services and the owner's address, hours and
// email come from the API, and anything the owner has not confirmed (testimonials, trust wording, the lifestyle photograph)
// is left out. Motion, from the design: the hero's text enters when the splash ends (hero-step.tsx), every section after the hero
// fades and rises as it scrolls into view (reveal.tsx), the prices count up (animated-price.tsx), and the hero's dark button leans
// toward the pointer (magnetic-link.tsx). All of it is quiet for reduced motion.

// Each section's width and padding are the design's: 1240 px at most, sides from 20 to 72 px, and a gap below.
const SECTION = "px-[clamp(20px,5vw,72px)] pb-[clamp(56px,8vw,112px)]";
const INNER = "mx-auto max-w-content";
const H2 = "font-display text-[length:clamp(28px,3.4vw,46px)] font-light";
const EYEBROW = "text-[11px] uppercase tracking-[0.24em] text-espresso-900/68";
const LABEL = "text-label uppercase text-espresso-900/68";

function Arrow() {
  return (
    <svg width="20" height="10" viewBox="0 0 20 10" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
      <path d="M0 5h18" />
      <path d="M14 1l4 4-4 4" />
    </svg>
  );
}

// The heading, the sentence under it, the two ways on, the script line, and the 3D bottle beside them. The panel's own script
// line is left out (script={false}) because this page has its own: the design has one script line per page, never for
// information.
export function HomeHero() {
  return (
    <section className="px-[clamp(20px,5vw,72px)] pb-[clamp(56px,8vw,112px)] pt-[clamp(24px,4vw,56px)]">
      <div
        className={`${INNER} grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] items-center gap-[clamp(28px,4vw,72px)]`}
      >
        <div className="min-w-0">
          <HeroStep step="eyebrow" className={`${EYEBROW} mb-[26px]`}>
            Cosmetics &amp; aesthetics
          </HeroStep>
          <h1 className="font-display text-[length:clamp(44px,6.4vw,92px)] font-light leading-[1.02] tracking-[-0.015em]">
            <HeroStep step="lineOne">Elevating your</HeroStep> <HeroStep step="lineTwo">natural beauty.</HeroStep>
          </h1>
          <HeroStep step="paragraph" className="mt-7 max-w-[44ch] text-[17px] font-light leading-[1.8] text-espresso-900/72">
            Advanced, personalized aesthetic treatments and expert skincare.
          </HeroStep>
          <HeroStep step="actions" className="mt-[38px] flex flex-wrap items-center gap-x-[26px] gap-y-3">
            <MagneticLink href="/shop" className={`${primaryButton} gap-3`}>
              Shop skincare
              <Arrow />
            </MagneticLink>
            <Link href="/treatments" className={textLink}>
              View treatments
            </Link>
          </HeroStep>
          <HeroStep step="script" className="mt-[46px] font-script text-[28px] text-champagne-700">
            Beauty inspired by real life
          </HeroStep>
        </div>
        <ScenePanel variant="hero" script={false} />
      </div>
    </section>
  );
}

// Real products with real prices from the API (R7). If there are none to show, or the API is down, the whole
// section is left out: the front door never shows an error for something it does not depend on. A card has the design's
// "Add to cart" bar, which puts one in the cart and shows the notice.
export function FeaturedProducts({ products }: { products: Product[] }) {
  if (products.length === 0) return null;

  return (
    <Reveal as="section" aria-labelledby="featured-heading" className={SECTION}>
      <div className={INNER}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-hairline pb-6">
          <h2 id="featured-heading" className={H2}>
            From the shop
          </h2>
          <Link href="/shop" className={textLink}>
            All products
          </Link>
        </div>
        <ul className="mt-[clamp(26px,3vw,44px)] grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-[clamp(18px,2.2vw,34px)]">
          {products.map((product) => (
            <li key={product.id} className="min-w-0">
              <FeaturedProductCard product={product} />
            </li>
          ))}
        </ul>
      </div>
    </Reveal>
  );
}

const MOST_TREATMENTS_SHOWN = 6;

// Every treatment begins with a consultation (rule R1), and a request is not a booking until the owner confirms it (rule R2).
// The rows are the services the API sends, with their own prices (R7): a treatment opens its page and the consultation opens
// its request form. The left panel is the design's tonal stand-in for a photograph, as decoration only: it has no caption and
// no text, and is swapped for a real photograph when the owner has one.
export function TreatmentsSection({ services }: { services: Service[] }) {
  const shown = services.slice(0, MOST_TREATMENTS_SHOWN);

  return (
    <Reveal as="section" aria-labelledby="treatments-heading" className={SECTION}>
      <div className={`${INNER} grid grid-cols-[repeat(auto-fit,minmax(290px,1fr))] items-center gap-[clamp(28px,4vw,76px)]`}>
        <div
          aria-hidden="true"
          className="relative aspect-[4/5] min-w-0 overflow-hidden rounded-md bg-[radial-gradient(120%_90%_at_22%_10%,var(--color-sand-75)_0%,var(--color-sand-400)_48%,var(--color-sand-500)_100%)]"
        >
          <div className="absolute inset-0 bg-[radial-gradient(42%_42%_at_62%_58%,rgb(255_255_255/0.5)_0%,rgb(255_255_255/0)_70%)]" />
        </div>
        <div className="min-w-0">
          <p className={EYEBROW}>Hale Aesthetic</p>
          <h2 id="treatments-heading" className={`${H2} mt-4 leading-[1.1]`}>
            Every treatment begins with a consultation.
          </h2>
          <p className="mt-5 max-w-[46ch] text-[16px] font-light leading-[1.8] text-espresso-900/72">
            We assess your skin first, then recommend what suits it. A requested time is not a booking until we confirm it.
          </p>
          {shown.length > 0 ? (
            <ul className="mt-8 border-t border-hairline">
              {shown.map((service) => (
                <li key={service.id}>
                  <Link
                    href={service.kind === "CONSULTATION" ? "/consultation" : `/treatments/${service.id}`}
                    className="flex items-baseline justify-between gap-5 border-b border-hairline py-[18px] transition-colors duration-(--motion-micro) ease-hale hover:bg-champagne-500/7"
                  >
                    <span className="font-display text-[22px]">{service.name}</span>
                    <span className="flex items-baseline gap-5 whitespace-nowrap">
                      <span className="text-[11px] uppercase tracking-[0.14em] text-espresso-900/68">
                        {formatDuration(service.durationMinutes)}
                      </span>
                      <span className="text-[15px]">{formatPrice(service.price)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-[30px]">
            <Link href="/consultation" className={textLink}>
              Request a consultation
            </Link>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

// The design's four trust points are marked "placeholder wording, to confirm with the owner", so only the two the shop itself
// guarantees are here: the consultation comes first (rule R1), and checkout takes cash or a bank transfer (the wording is the
// checkout's own). "Made in small batches" and "dispatch within two working days" are claims only the owner can confirm.
const TRUST_POINTS = [
  { title: "Consultation first", body: "Treatments follow an assessment." },
  { title: "Cash or bank transfer", body: "Pay the courier or at collection, or by bank transfer." },
];

export function TrustPoints() {
  return (
    <Reveal className="px-[clamp(20px,5vw,72px)] pb-[clamp(56px,8vw,104px)]">
      <ul
        className={`${INNER} grid grid-cols-[repeat(auto-fit,minmax(max(170px,21%),1fr))] gap-[26px] border-y border-hairline py-8`}
      >
        {TRUST_POINTS.map((point) => (
          <li key={point.title} className="flex min-w-0 items-start gap-[13px]">
            <span aria-hidden="true" className="mt-2 size-1 flex-none rounded-full bg-champagne-500" />
            <div>
              <div className="text-[14px] font-medium">{point.title}</div>
              <div className="mt-[5px] text-[13px] leading-[1.6] text-espresso-900/68">{point.body}</div>
            </div>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

// The dark band: ask a question on WhatsApp. The design adds "We reply during opening hours", which is not promised here
// because the owner has not confirmed any hours.
export function WhatsAppBand() {
  return (
    <Reveal as="section" aria-labelledby="whatsapp-heading" className="pb-[clamp(56px,8vw,112px)]">
      <div className="bg-espresso-900 px-[clamp(20px,5vw,72px)] py-[clamp(44px,6vw,86px)] text-ivory">
        <div className={`${INNER} flex flex-wrap items-end justify-between gap-7`}>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.24em] text-ivory/60">Questions about your skin?</p>
            <h2
              id="whatsapp-heading"
              className="mt-[14px] font-display text-[length:clamp(30px,4.2vw,56px)] font-light leading-[1.1]"
            >
              Message us on WhatsApp.
            </h2>
            <p className="mt-[14px] text-[15px] text-ivory/65">{business.phone}</p>
          </div>
          <a
            href={business.whatsappUrl}
            className="inline-flex min-h-12 items-center gap-3 rounded-md bg-champagne-500 px-7 text-[12px] font-medium uppercase tracking-[0.16em] text-espresso-900 transition-colors duration-(--motion-micro) ease-hale hover:bg-champagne-300"
          >
            Ask on WhatsApp
            <Arrow />
          </a>
        </div>
      </div>
    </Reveal>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className={LABEL}>{label}</div>
      <div className="mt-2 text-[16px] leading-[1.7]">{children}</div>
    </div>
  );
}

// The owner's address, contact details and opening hours, as set in the API's settings. A part the owner has not set is not
// drawn (no empty heading), and with neither an address nor hours the whole section is left out: it never shows a
// placeholder. The design's sentence about the studio and the clinic sharing an address is a claim the owner has not
// confirmed, so it is not here.
export function VisitUs({ details }: { details: BusinessDetails }) {
  const { addressLines, email, openingHours } = details;
  if (addressLines.length === 0 && openingHours.length === 0) return null;

  return (
    <Reveal as="section" aria-labelledby="visit-heading" className="px-[clamp(20px,5vw,72px)] pb-[clamp(56px,8vw,104px)]">
      <div className={`${INNER} grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-[clamp(28px,4vw,72px)]`}>
        <div className="min-w-0">
          <h2 id="visit-heading" className={H2}>
            Visit us
          </h2>
        </div>
        <div className="grid min-w-0 content-start gap-6">
          {addressLines.length > 0 ? (
            <Detail label="Address">
              {addressLines.map((line, index) => (
                <Fragment key={line}>
                  {index > 0 ? <br /> : null}
                  {line}
                </Fragment>
              ))}
            </Detail>
          ) : null}
          <Detail label="Contact">
            {business.phone}
            {email ? (
              <>
                <br />
                <a href={`mailto:${email}`} className="inline-flex items-center pointer-coarse:min-h-11 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900">
                  {email}
                </a>
              </>
            ) : null}
          </Detail>
        </div>
        {openingHours.length > 0 ? (
          <div className="min-w-0">
            <div className={LABEL}>Opening hours</div>
            <dl className="mt-3 border-t border-hairline">
              {openingHours.map((entry) => (
                <div
                  key={`${entry.days}|${entry.hours}`}
                  className="flex justify-between gap-4 border-b border-hairline py-[13px] text-[15px]"
                >
                  <dt className="text-espresso-900/68">{entry.days}</dt>
                  <dd>{entry.hours}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </div>
    </Reveal>
  );
}
