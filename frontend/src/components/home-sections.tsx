import Link from "next/link";
import { Fragment, type CSSProperties, type ReactNode } from "react";

import { FeaturedProductCard } from "@/components/featured-product-card";
import { HeroSettle, HeroStep } from "@/components/hero-step";
import { MagneticPill } from "@/components/magnetic-pill";
import { ProductRail } from "@/components/product-rail";
import { Reveal } from "@/components/reveal";
import { EyebrowChip } from "@/components/ui/eyebrow-chip";
import { Photo } from "@/components/ui/photo";
import { PillButton } from "@/components/ui/pill-button";
import { ProductFrame } from "@/components/ui/product-frame";
import { business } from "@/lib/business";
import type { BusinessDetails } from "@/lib/business-details";
import type { Product, Service } from "@/lib/catalogue";
import { formatPrice } from "@/lib/money";
import { formatDuration } from "@/lib/services";

// The landing page of the v2 design (Public-v2-Landing-1440 and -390), one component per section: a photograph hero, the introduction,
// the shop's favourites, Hale Aesthetic, the closing band, WhatsApp and Visit us. The design's placeholders are never written into a
// section: prices, services, the product count and the owner's address, hours and email come from the API, and anything the owner has
// not confirmed is left out. Motion, from the design: the hero enters when the splash ends (hero-step.tsx), each section after the hero
// fades and rises as it scrolls into view (reveal.tsx), the prices count up (animated-price.tsx), the hero's primary button leans toward
// the pointer (magnetic-pill.tsx), and the photographs, the statement's words and the closing band follow the scroll in CSS (globals.css).
// All of it is quiet for reduced motion.

const INNER = "mx-auto max-w-content px-6";
const EYEBROW = "t-label text-ink-3";

function Icon({ size = 22, children }: { size?: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

// The round dark or white badge a tile opens with.
function Badge({ size, tone, children }: { size: "sm" | "lg"; tone: "ink" | "paper"; children: ReactNode }) {
  return (
    <span
      className={`inline-flex flex-none items-center justify-center rounded-pill ${size === "lg" ? "size-[60px]" : "size-12"} ${
        tone === "ink" ? "bg-ink text-paper" : "bg-paper text-ink"
      }`}
    >
      {children}
    </span>
  );
}

// --- the hero ----------------------------------------------------------------------------------------------------------------------

// A little stack of the shop's own pictures (the photograph, or the plate where there is none), and a count that the API gives.
function HeroCaption({ productCount, products }: { productCount: number; products: Product[] }) {
  return (
    <HeroStep step="caption" className="flex items-center gap-4">
      <span className="flex">
        {products.slice(0, 3).map((product) => (
          <span key={product.id} className="-ml-4 size-12 overflow-hidden rounded-pill border-2 border-paper bg-cream first:ml-0">
            <ProductFrame
              thumb={48}
              name={product.name}
              size={product.sizeLabel}
              packaging={product.packagingType}
              imageUrl={product.imageUrl}
              imageAlt={product.imageAlt}
              decorative
            />
          </span>
        ))}
        <span aria-hidden="true" className="-ml-4 inline-flex size-12 items-center justify-center rounded-pill border-2 border-paper bg-ink-2 text-[17px] text-paper first:ml-0">
          +
        </span>
      </span>
      <span className="text-[16px] leading-[23px] text-paper">
        {productCount} {productCount === 1 ? "product" : "products"}
        <br />
        <span className="text-paper/78">in the shop now</span>
      </span>
    </HeroStep>
  );
}

// A photograph full bleed behind the headline, under a scrim measured so the headline and the glass hold their contrast on its brightest
// part. There is no drawn or 3D product in it. The count and the pictures in the caption come from the API; without them the caption is
// left out and the rest is the same.
export function HomeHero({ productCount, products = [] }: { productCount?: number; products?: Product[] }) {
  return (
    <section id="top" aria-label="Hale Cosmetics" className="relative flex min-h-[880px] flex-col overflow-hidden bg-slot-dark font-ui">
      <HeroSettle>
        <Photo slot="hero" preload decorative sizes="100vw" />
        <div aria-hidden="true" className="hero-scrim absolute inset-0" />
      </HeroSettle>

      <div className="relative z-[2] mx-auto flex w-full max-w-content flex-1 flex-col px-6 pb-16 pt-[156px]">
        <div className="flex flex-1 items-center">
          <div className="min-w-0 max-w-[900px]">
            <HeroStep step="chip">
              <EyebrowChip tone="photo">Skincare and treatments</EyebrowChip>
            </HeroStep>
            <h1 className="mt-7 font-medium">
              <HeroStep step="lineOne">
                <span className="t-display block text-paper">Elevating your</span>
              </HeroStep>{" "}
              <HeroStep step="lineTwo">
                <span className="t-display block text-paper">natural beauty</span>
              </HeroStep>{" "}
              <HeroStep step="lineThree">
                <span className="t-display block text-paper">with expert care</span>
              </HeroStep>
            </h1>
          </div>
        </div>

        <div className="mt-16 flex flex-wrap items-end justify-between gap-10">
          {productCount !== undefined && productCount > 0 ? <HeroCaption productCount={productCount} products={products} /> : <span />}
          <div className="min-w-[280px] flex-[0_1_380px]">
            <HeroStep step="paragraph" className="t-lead text-paper/88">
              Advanced, personalised aesthetic treatments and expert skincare, made for your skin. Every treatment begins with a consultation, so the
              plan fits you.
            </HeroStep>
            <HeroStep step="actions" className="mt-7 flex flex-wrap gap-3">
              <MagneticPill href="/shop" tone="onDark">
                Shop skincare
              </MagneticPill>
              <PillButton href="/treatments" tone="glass">
                View treatments
              </PillButton>
            </HeroStep>
          </div>
        </div>
      </div>
    </section>
  );
}

// A glass button, bottom right, that takes the visitor back to the top once two screens have been scrolled (it is always there where the
// browser cannot tie it to the scroll).
export function BackToTop() {
  return (
    <div className="sticky bottom-6 z-[45] flex h-0 justify-end font-ui">
      <a
        href="#top"
        aria-label="Back to the top"
        className="back-top glass-badge press -mt-[72px] mr-6 inline-flex size-12 items-center justify-center rounded-pill shadow-elev-3 focus-visible:focus-ring"
      >
        <Icon>
          <path d="M12 19V6" />
          <path d="M6 11.5 12 5.5l6 6" />
        </Icon>
      </a>
    </div>
  );
}

// --- the introduction --------------------------------------------------------------------------------------------------------------

const STATEMENT =
  "Hale makes skincare for everyday use and offers aesthetic treatments by appointment. Every treatment begins with a consultation, so what we suggest suits your skin.";

// Every word of the statement lights up from 30 to 100 percent as it crosses the screen, one after another. The words are the text
// itself, so a screen reader reads one ordinary sentence.
function Statement() {
  const words = STATEMENT.split(" ");

  return (
    <p className="t-statement indent-[72px] text-ink">
      {words.map((word, index) => {
        const start = Math.round(14 + (index * 40) / words.length);
        return (
          <span key={index} className="scroll-word" style={{ animationRange: `entry ${start}% cover ${start + 12}%` } as CSSProperties}>
            {word}{" "}
          </span>
        );
      })}
    </p>
  );
}

export function Introduction() {
  return (
    <section aria-label="About Hale" className="bg-paper py-30">
      <div className={`${INNER} grid grid-cols-[minmax(280px,400px)_minmax(0,1fr)] items-start gap-24 @max-[900px]/page:grid-cols-1 @max-[900px]/page:gap-12`}>
        <div className="scroll-wipe relative aspect-photo overflow-hidden rounded-card bg-cream">
          <div className="scroll-parallax absolute inset-x-0 -inset-y-[8%]">
            <Photo slot="introMask" sizes="(min-width: 900px) 400px, 100vw" />
          </div>
        </div>
        <div>
          <Statement />
          <Reveal className="mt-[72px] grid grid-cols-2 gap-4 @max-[560px]/page:grid-cols-1">
            <div className="flex min-h-[350px] flex-col justify-between rounded-card bg-paper-3 p-9">
              <div>
                <h2 className="t-h3 text-ink">A consultation comes first.</h2>
                <p className="mt-3.5 t-body text-ink-2">
                  We talk through your skin and what you would like help with, then confirm the time by phone. Nothing is reserved until we confirm it.
                </p>
              </div>
              <div>
                <PillButton href="/consultation">Request a consultation</PillButton>
              </div>
            </div>
            <div className="relative min-h-[350px] overflow-hidden rounded-card bg-cream">
              <Photo slot="introDropper" sizes="(min-width: 900px) 300px, 100vw" />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

// --- from the shop -----------------------------------------------------------------------------------------------------------------

// Real products with real prices from the API (R7). If there are none to show, or the API is down, the whole section is left out: the
// front door never shows an error for something it does not depend on. A card has the "Add to cart" bar, which puts one in the cart
// and shows the notice.
export function FeaturedProducts({ products }: { products: Product[] }) {
  if (products.length === 0) return null;

  return (
    <Reveal as="section" id="shop" aria-labelledby="featured-heading" className="bg-paper-3 py-30 font-ui">
      <div className={INNER}>
        <div className="text-center">
          <div className={EYEBROW}>Shop our favourites</div>
          <h2 id="featured-heading" className="t-h1 mt-4 text-ink">
            Skincare for every day
          </h2>
        </div>
        <div className="mt-14">
          <ProductRail>
            {products.map((product) => (
              <FeaturedProductCard key={product.id} product={product} />
            ))}
          </ProductRail>
        </div>
      </div>
    </Reveal>
  );
}

// --- Hale Aesthetic ----------------------------------------------------------------------------------------------------------------

const MOST_TREATMENTS_SHOWN = 6;

// Every treatment begins with a consultation (rule R1), and a request is not a booking until the owner confirms it (rule R2). The list is
// the services the API sends, with their own prices (R7): a treatment opens its page and the consultation opens its request form. If the
// API cannot be reached the tile with the list is left out, and the rest still says what it says and still links to the consultation
// request. On a phone the small photograph is dropped.
export function TreatmentsSection({ services }: { services: Service[] }) {
  const shown = services.slice(0, MOST_TREATMENTS_SHOWN);
  const withList = services.length > 0;

  return (
    <section id="aesthetic" aria-labelledby="treatments-heading" className="bg-paper py-30 font-ui">
      <div className={`${INNER} scroll-settle`}>
        <Reveal className="flex flex-wrap items-end justify-between gap-12">
          <div>
            <div className={EYEBROW}>Hale Aesthetic</div>
            <h2 id="treatments-heading" className="t-h1 mt-4 text-ink">
              Treatments, by appointment
            </h2>
          </div>
          <p className="t-lead max-w-[420px] text-ink-2">You ask for a time. We check the diary and confirm it by phone. Nothing is reserved until we do.</p>
        </Reveal>

        <Reveal
          className={`mt-14 grid gap-8 ${
            withList ? "grid-cols-4 grid-rows-[302px_302px]" : "grid-cols-3 grid-rows-[302px_302px]"
          } @max-[1140px]/page:grid-cols-2 @max-[1140px]/page:grid-rows-none @max-[560px]/page:grid-cols-1`}
        >
          <div className="scroll-wipe relative col-span-2 row-span-2 overflow-hidden rounded-card bg-cream @max-[1140px]/page:row-span-1 @max-[1140px]/page:min-h-[420px] @max-[560px]/page:col-span-1 @max-[560px]/page:aspect-square @max-[560px]/page:min-h-0">
            <Photo slot="treatmentFacial" sizes="(min-width: 900px) 600px, 100vw" />
            <span className="absolute bottom-[164px] left-1/2 z-[3] -translate-x-1/2">
              <Badge size="lg" tone="ink">
                <Icon size={24}>
                  <path d="M5 19.5C5 11.5 10 6.5 19.2 5.3c1 9.4-3.8 14.4-12 14.4Z" />
                  <path d="M5.4 19.3c2-5 5-8.2 9.1-10.4" />
                </Icon>
              </Badge>
            </span>
            <div className="glass-badge absolute inset-x-8 bottom-8 flex h-[132px] flex-col justify-center rounded-panel px-7 py-6">
              <div className="text-[20px] font-semibold leading-7">Hale Aesthetic</div>
              <div className="mt-1.5 text-[16px] leading-6 text-ink-2">Treatments carried out by appointment, after a consultation.</div>
            </div>
          </div>

          <div className="col-start-3 row-start-1 flex min-h-[302px] flex-col justify-between rounded-card bg-ink-2 p-6 @max-[1140px]/page:col-start-auto @max-[1140px]/page:row-start-auto">
            <Badge size="sm" tone="paper">
              <Icon>
                <path d="M5 12.5 10 17.5 19 7" />
              </Icon>
            </Badge>
            <div>
              <h3 className="t-h3 text-paper">Nothing is booked until we confirm it</h3>
              <p className="mt-2.5 text-[15px] leading-6 text-paper/82">You ask for a date and a time. We check the diary and confirm it by phone.</p>
              <div className="mt-[18px]">
                <PillButton href="/consultation" tone="onDark" compact fullWidth>
                  Request a consultation
                </PillButton>
              </div>
            </div>
          </div>

          <div className="scroll-wipe relative col-start-3 row-start-2 min-h-[302px] overflow-hidden rounded-card bg-cream @max-[1140px]/page:col-start-auto @max-[1140px]/page:row-start-auto @max-[560px]/page:hidden">
            <Photo slot="treatmentLips" sizes="(min-width: 900px) 300px, 100vw" />
          </div>

          {withList ? (
            <div className="col-start-4 row-span-2 row-start-1 flex flex-col rounded-card bg-paper-3 p-7 @max-[1140px]/page:col-start-auto @max-[1140px]/page:row-start-auto @max-[1140px]/page:col-span-2 @max-[1140px]/page:row-span-1 @max-[560px]/page:col-span-1">
              <Badge size="sm" tone="ink">
                <Icon>
                  <path d="M6 5.5h12a2.5 2.5 0 0 1 2.5 2.5v10a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V8A2.5 2.5 0 0 1 6 5.5Z" />
                  <path d="M8 3.5v4M16 3.5v4" />
                  <path d="M3.5 10.5h17" />
                </Icon>
              </Badge>
              <div className="t-numeral mt-6 text-ink">{services.length}</div>
              <p className="mt-1.5 text-[15px] leading-6 text-ink-2">
                {services.length === 1 ? "thing" : "things"} you can ask for{services.some((service) => service.kind === "CONSULTATION") ? ", including the consultation" : ""}. Each one
                is confirmed by us before it is booked.
              </p>
              <ul className="mt-5 border-t border-line-1">
                {shown.map((service) => (
                  <li key={service.id}>
                    <Link
                      href={service.kind === "CONSULTATION" ? "/consultation" : `/treatments/${service.id}`}
                      className="flex items-baseline justify-between gap-3 border-b border-line-1 py-[13px] focus-visible:focus-ring"
                    >
                      <span className="min-w-0">
                        <span className="block text-[16px] font-medium text-ink">{service.name}</span>
                        <span className="block text-[13px] text-ink-3">{formatDuration(service.durationMinutes)}</span>
                      </span>
                      <span className="whitespace-nowrap text-[14px] font-medium text-ink">{formatPrice(service.price)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Reveal>
      </div>
    </section>
  );
}

// --- the closing band --------------------------------------------------------------------------------------------------------------

// Three facts the shop itself guarantees (the design's own): a request carries a reference (rule R2's follow-up), checkout takes cash or a
// bank transfer and has no card payment, and an order is delivered or collected.
const FACTS = [
  {
    title: "You get a reference to follow it",
    body: "Every request carries a reference you can use to check where it is.",
    paths: [
      "M7 4.5h7.5L19 9v10.5a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 6 19.5v-13A1.5 1.5 0 0 1 7.5 4.5Z",
      "M14 4.6V9.2h4.6",
      "M9.2 13.4h6M9.2 16.6h4",
    ],
  },
  {
    title: "Cash or bank transfer",
    body: "There is no card payment on this site.",
    paths: ["M12 3.6 20 7.7v8.6L12 20.4 4 16.3V7.7Z", "M4 7.7 12 11.9l8-4.2", "M12 11.9v8.5"],
  },
  {
    title: "Delivery or collection",
    body: "Choose either one when you check out.",
    paths: [
      "M3.5 7h9.8v9.5H3.5Z",
      "M13.3 10.6h3.3l2.9 3.1v2.8h-6.2Z",
      "M7.2 16.3a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8Zm9.5 0a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8Z",
    ],
  },
];

// A dark band that slides up over the section above it, over a dark photograph that drifts as the page scrolls. Every request is
// named here a second time ("a consultation comes first" is said twice on this page, and no more).
export function ConsultationBand() {
  return (
    <section
      aria-labelledby="consultation-heading"
      className="relative z-[3] -mt-10 overflow-hidden bg-slot-dark font-ui shadow-[0_-24px_64px_rgba(17,17,17,0.28)]"
    >
      <div aria-hidden="true" className="scroll-parallax absolute inset-x-0 -inset-y-[8%] overflow-hidden">
        <Photo slot="ctaFerns" decorative sizes="100vw" />
      </div>
      <div aria-hidden="true" className="band-scrim absolute inset-0" />
      <Reveal
        className={`${INNER} relative z-[2] grid grid-cols-[minmax(0,1fr)_minmax(300px,470px)] items-center gap-20 py-[140px] @max-[900px]/page:grid-cols-1 @max-[900px]/page:gap-14 @max-[900px]/page:py-24`}
      >
        <div>
          <div className="t-label text-paper/70">Before you book</div>
          <h2 id="consultation-heading" className="t-h1 mt-[18px] text-paper">
            Every treatment starts
            <br />
            with a consultation
          </h2>
          <div className="mt-10">
            <PillButton href="/consultation" tone="onDark">
              Request a consultation
            </PillButton>
          </div>
        </div>
        <ul className="flex flex-col gap-[34px]">
          {FACTS.map((fact) => (
            <li key={fact.title} className="flex items-start gap-5">
              <span className="glass-badge inline-flex size-[70px] flex-none items-center justify-center rounded-pill">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {fact.paths.map((d) => (
                    <path key={d} d={d} />
                  ))}
                </svg>
              </span>
              <span className="pt-2">
                <span className="block text-[20px] font-semibold leading-7 text-paper">{fact.title}</span>
                <span className="mt-1 block text-[16px] leading-6 text-paper/84">{fact.body}</span>
              </span>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

// --- WhatsApp ----------------------------------------------------------------------------------------------------------------------

// Ask a question on WhatsApp. The design's number is a placeholder; the real one is the confirmed phone number, which is also the
// WhatsApp number. The design adds no promise of a reply time, because the owner has not confirmed any.
export function WhatsAppBand() {
  return (
    <Reveal as="section" aria-labelledby="whatsapp-heading" className="bg-paper-3 py-22 font-ui">
      <div className={`${INNER} flex flex-wrap items-center justify-between gap-10`}>
        <div className="flex items-center gap-6">
          <Badge size="lg" tone="ink">
            <Icon size={26}>
              <path d="M4.6 19.4 6 15.1A7.6 7.6 0 1 1 8.9 18Z" />
              <path d="M9.6 9.6c.4 2.4 2.4 4.4 4.8 4.8l.9-1.3 1.9.8v1.4c-3 .6-6.6-2.4-7.9-5.3l1.1-.8Z" />
            </Icon>
          </Badge>
          <div>
            <h2 id="whatsapp-heading" className="t-h2 text-ink">
              Ask on WhatsApp
            </h2>
            <p className="mt-2 t-body text-ink-2">A question about a product or a treatment? Send us a message.</p>
          </div>
        </div>
        <PillButton href={business.whatsappUrl}>{business.phone}</PillButton>
      </div>
    </Reveal>
  );
}

// --- Visit us ----------------------------------------------------------------------------------------------------------------------

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-t border-line-1 pt-6">
      <div className="t-label text-ink-3">{label}</div>
      <div className="mt-2.5 text-[20px] font-light leading-[30px] text-ink">{children}</div>
    </div>
  );
}

// The owner's address, opening hours and email, as set in the API's settings. A part the owner has not set is not drawn (no empty
// heading), and with neither an address nor hours the whole section is left out: it never shows a placeholder, and the WhatsApp band runs
// straight into the footer. The design's sentence about the studio and the clinic sharing an address is a claim the owner has not
// confirmed, so it is not here.
export function VisitUs({ details }: { details: BusinessDetails }) {
  const { addressLines, email, openingHours } = details;
  if (addressLines.length === 0 && openingHours.length === 0) return null;

  return (
    <Reveal as="section" aria-labelledby="visit-heading" className="bg-paper py-28 font-ui">
      <div className={INNER}>
        <div>
          <div className={EYEBROW}>Visit us</div>
          <h2 id="visit-heading" className="t-h2 mt-4 text-ink">
            Where to find Hale
          </h2>
        </div>
        <div className="mt-11 grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-8">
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
          {openingHours.length > 0 ? (
            <Detail label="Opening hours">
              {openingHours.map((entry) => (
                <div key={`${entry.days}|${entry.hours}`}>
                  {entry.days}, {entry.hours}
                </div>
              ))}
            </Detail>
          ) : null}
          {email ? (
            <Detail label="Email">
              <a href={`mailto:${email}`} className="link-draw inline-flex items-center focus-visible:focus-ring pointer-coarse:min-h-11">
                {email}
              </a>
            </Detail>
          ) : null}
        </div>
      </div>
    </Reveal>
  );
}
