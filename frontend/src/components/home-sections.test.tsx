import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HeroSettle, HeroStep } from "@/components/hero-step";
import { MagneticPill } from "@/components/magnetic-pill";
import { Reveal } from "@/components/reveal";
import { findAll } from "@/lib/test-tree";

import {
  BackToTop,
  ConsultationBand,
  FeaturedProducts,
  HomeHero,
  Introduction,
  TreatmentsSection,
  VisitUs,
  WhatsAppBand,
} from "@/components/home-sections";
import { business } from "@/lib/business";
import type { BusinessDetails } from "@/lib/business-details";
import type { Product, Service } from "@/lib/catalogue";

function product(id: number): Product {
  return {
    id,
    name: `Product ${id}`,
    description: null,
    howToUse: null,
    sizeLabel: "15 ml",
    price: "2000.00",
    categoryId: 1,
    categoryName: "Serums",
    packagingType: "DROPPER",
    imageUrl: null,
    imageAlt: null,
    inStock: true,
  };
}

function service(id: number, overrides: Partial<Service> = {}): Service {
  return { id, name: `Service ${id}`, description: null, price: "15000.00", durationMinutes: 60, kind: "TREATMENT", ...overrides };
}

const NOTHING: BusinessDetails = { email: null, addressLines: [], openingHours: [] };

const text = (html: string) => html.replace(/<br\/?>/g, " ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

// The landing page of the v2 design (Public-v2-Landing-1440 and -390). The designs' placeholders (address, hours, testimonials, trust
// wording, sample prices) are never written into a section: they come from the API or are left out.
describe("HomeHero", () => {
  const html = renderToStaticMarkup(<HomeHero />);

  it("is the page's one heading, in three lines that read as one sentence", () => {
    const heading = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "";

    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(text(heading)).toBe("Elevating your natural beauty with expert care");
    expect(heading.match(/t-display/g)).toHaveLength(3);
  });

  it("has the chip above the heading and the paragraph under it, and says that a treatment begins with a consultation", () => {
    expect(html).toMatch(/<span[^>]*glass-photo[^>]*>Skincare and treatments</);
    expect(text(html)).toContain(
      "Advanced, personalised aesthetic treatments and expert skincare, made for your skin. Every treatment begins with a consultation, so the plan fits you.",
    );
  });

  it("links to the shop with the white pill and to the treatments with the glass one", () => {
    const shop = html.match(/<a [^>]*href="\/shop"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";
    const treatments = html.match(/<a [^>]*href="\/treatments"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";

    expect(shop).toContain("Shop skincare");
    expect(shop).toContain("data-badge");
    expect(shop).toContain("bg-paper text-ink");
    expect(treatments).toContain("View treatments");
    expect(treatments).toContain("glass-photo");
    expect(treatments).not.toContain("data-badge");
  });

  it("is a photograph behind a scrim, with no 3D scene and no drawn product in it", () => {
    expect(html).toContain("bg-slot-dark");
    expect(html).toContain("min-h-[880px]");
    expect(html).toMatch(/<img[^>]*alt=""/);
    expect(html).toMatch(/<div aria-hidden="true" class="hero-scrim absolute inset-0">/);
    expect(html).not.toMatch(/data-scene|<canvas|font-script|champagne|espresso|uppercase/);
  });

  it("is named for the business, as the landing section the 'Back to the top' button goes to", () => {
    expect(html).toMatch(/<section id="top" aria-label="Hale Cosmetics"/);
  });

  it("has no caption without a count, as when the API cannot be reached", () => {
    expect(html).not.toContain("in the shop now");
    expect(renderToStaticMarkup(<HomeHero productCount={0} products={[]} />)).not.toContain("in the shop now");
  });

  it("has a caption with the API's count and the pictures of the first three products when it has them", () => {
    const withCaption = renderToStaticMarkup(<HomeHero productCount={12} products={[1, 2, 3, 4, 5].map(product)} />);

    expect(text(withCaption)).toContain("12 products in the shop now");
    expect(withCaption.match(/rounded-pill border-2 border-paper/g)).toHaveLength(4); // three pictures and the plus
    expect(withCaption).toMatch(/aria-hidden="true" class="[^"]*border-2 border-paper[^"]*">\+</);
    expect(text(renderToStaticMarkup(<HomeHero productCount={1} products={[product(1)]} />))).toContain("1 product in the shop now");
  });

  it("enters in the design's order, the caption after the buttons", () => {
    const steps = findAll(HomeHero({ productCount: 2, products: [product(1)] }), (element) => element.type === HeroStep).map((element) => element.props.step);

    expect(steps).toEqual(["chip", "lineOne", "lineTwo", "lineThree", "paragraph", "actions"]);
    expect(renderToStaticMarkup(<HomeHero productCount={2} products={[product(1)]} />).indexOf("delay-1140")).toBeGreaterThan(-1);
  });

  it("settles the photograph from a zoom when the splash ends", () => {
    expect(findAll(HomeHero({}), (element) => element.type === HeroSettle)).toHaveLength(1);
  });

  it("makes the white Shop skincare pill the one that leans toward the pointer, and not the glass one beside it", () => {
    const magnetic = findAll(HomeHero({}), (element) => element.type === MagneticPill);

    expect(magnetic).toHaveLength(1);
    expect(magnetic[0].props.href).toBe("/shop");
  });

  it("does not reveal the hero on scroll (it enters with the splash instead)", () => {
    expect(findAll(HomeHero({}), (element) => element.type === Reveal)).toHaveLength(0);
  });
});

describe("BackToTop", () => {
  const html = renderToStaticMarkup(<BackToTop />);

  it("is a named link back to the hero, in glass, 48 px round", () => {
    expect(html).toMatch(/<a [^>]*href="#top"[^>]*aria-label="Back to the top"|<a [^>]*aria-label="Back to the top"[^>]*href="#top"/);
    expect(html).toContain("glass-badge");
    expect(html).toContain("size-12");
    expect(html).toContain("back-top");
  });

  it("sits at the bottom right of the screen without taking any room", () => {
    expect(html).toMatch(/^<div class="[^"]*sticky bottom-6[^"]*h-0[^"]*justify-end/);
  });
});

describe("Introduction", () => {
  const html = renderToStaticMarkup(<Introduction />);

  it("says what Hale is in one sentence, whose words light up one after another as it crosses the screen", () => {
    const statement = html.match(/<p class="t-statement[^"]*">([\s\S]*?)<\/p>/)?.[1] ?? "";

    expect(text(statement)).toBe(
      "Hale makes skincare for everyday use and offers aesthetic treatments by appointment. Every treatment begins with a consultation, so what we suggest suits your skin.",
    );
    expect(statement.match(/class="scroll-word"/g)).toHaveLength(text(statement).split(" ").length);
    expect(statement).toContain("animation-range:entry");
  });

  it("starts with the portrait and ends with a tile whose heading says the consultation comes first", () => {
    expect(html).toContain("scroll-wipe");
    expect(html).toMatch(/<h2[^>]*>A consultation comes first\.</);
    expect(html).toContain("We talk through your skin and what you would like help with, then confirm the time by phone. Nothing is reserved until we confirm it.");
    expect(html).toMatch(/<a [^>]*href="\/consultation"[^>]*>Request a consultation</);
  });

  it("has two photographs, both with their own alternative text", () => {
    expect(html.match(/<img/g)).toHaveLength(2);
    expect(html).not.toMatch(/<img[^>]*alt=""/);
  });

  it("is one column from 900 px down, measured on the page", () => {
    expect(html).toContain("@max-[900px]/page:grid-cols-1");
  });
});

describe("FeaturedProducts", () => {
  it("is left out when there is nothing to show", () => {
    expect(renderToStaticMarkup(<FeaturedProducts products={[]} />)).toBe("");
  });

  it("has the design's heading and each product as a link to its page", () => {
    const html = renderToStaticMarkup(<FeaturedProducts products={[product(1), product(2)]} />);

    expect(html).toContain("Shop our favourites");
    expect(html).toMatch(/<h2[^>]*>Skincare for every day</);
    expect(html).toMatch(/<a [^>]*href="\/shop\/1"/);
    expect(html).toMatch(/<a [^>]*href="\/shop\/2"/);
    expect(html).toContain('id="shop"');
  });

  it("puts the cards on the rail, with its named arrows", () => {
    const html = renderToStaticMarkup(<FeaturedProducts products={[product(1), product(2)]} />);

    expect(html).toMatch(/<ul[^>]*snap-x/);
    expect(html.match(/<li class="w-\[328px\]/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Previous products"');
    expect(html).toContain('aria-label="More products"');
  });

  it("gives each card the Add to cart bar", () => {
    const html = renderToStaticMarkup(<FeaturedProducts products={[product(1), product(2)]} />);

    expect(html.match(/>Add to cart<\/button>/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Add to cart: Product 1"');
  });

  it("shows each product's own price, as the API sent it (rule R7)", () => {
    const html = renderToStaticMarkup(<FeaturedProducts products={[product(1)]} />);

    expect(html).toContain("Rs. 2,000");
    expect(html).not.toContain("Rs. 0");
  });

  it("is the pale grey band of the design, with no first-round tokens", () => {
    const html = renderToStaticMarkup(<FeaturedProducts products={[product(1)]} />);

    expect(html).toContain("bg-paper-3");
    expect(html).not.toMatch(/uppercase|champagne|espresso|font-display|hairline/);
  });
});

describe("TreatmentsSection", () => {
  const services = [
    service(1, { name: "Consultation", kind: "CONSULTATION", price: "2500.00", durationMinutes: 30 }),
    service(2, { name: "Hydra Facial", price: "15000.00", durationMinutes: 60 }),
    service(3, { name: "Lip Blushing", price: "10000.00", durationMinutes: 90 }),
  ];

  it("has the design's heading and says that you ask for a time and nothing is reserved until the owner confirms it (rule R2)", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={services} />);

    expect(html).toContain("Hale Aesthetic");
    expect(html).toMatch(/<h2[^>]*>Treatments, by appointment</);
    expect(html).toContain("You ask for a time. We check the diary and confirm it by phone. Nothing is reserved until we do.");
    expect(html).toMatch(/<h3[^>]*>Nothing is booked until we confirm it</);
  });

  it("lists each service with how long it takes and its price from the API", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={services} />);

    expect(html).toContain("Consultation");
    expect(html).toContain("30 min");
    expect(html).toContain("Rs. 2,500");
    expect(html).toContain("Hydra Facial");
    expect(html).toContain("Rs. 15,000");
    expect(html).toContain("90 min");
    expect(html).toContain("Rs. 10,000");
  });

  it("counts the services the API sent, and names the consultation only when there is one", () => {
    const withConsultation = text(renderToStaticMarkup(<TreatmentsSection services={services} />));
    const without = text(renderToStaticMarkup(<TreatmentsSection services={[service(2), service(3)]} />));

    expect(withConsultation).toContain("3things you can ask for, including the consultation. Each one is confirmed by us before it is booked.");
    expect(without).toContain("2things you can ask for. Each one is confirmed by us before it is booked.");
    expect(text(renderToStaticMarkup(<TreatmentsSection services={[service(2)]} />))).toContain("1thing you can ask for.");
  });

  it("opens a treatment's own page, and the consultation's request form", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={services} />);

    expect(html).toMatch(/<a [^>]*href="\/treatments\/2"[^>]*>[\s\S]*?Hydra Facial/);
    expect(html).toMatch(/<a [^>]*href="\/treatments\/3"[^>]*>[\s\S]*?Lip Blushing/);
    expect(html).not.toContain('href="/treatments/1"');
    expect(html).toMatch(/<a [^>]*href="\/consultation"[^>]*>[\s\S]*?Consultation[\s\S]*?30 min/);
  });

  it("has a dark tile with a button to request a consultation", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={services} />);

    expect(html).toMatch(/<a [^>]*href="\/consultation"[^>]*>Request a consultation</);
    expect(html).toContain("bg-ink-2");
  });

  it("shows at most six services", () => {
    const many = Array.from({ length: 9 }, (_, index) => service(index + 10, { name: `Treatment number ${index + 10}` }));
    const html = renderToStaticMarkup(<TreatmentsSection services={many} />);

    expect(html.match(/Treatment number \d+/g)).toHaveLength(6);
    expect(html).toContain("Treatment number 15");
    expect(html).not.toContain("Treatment number 16");
  });

  it("still says what it says, with no list, when the services could not be loaded", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={[]} />);

    expect(html).toMatch(/<h2[^>]*>Treatments, by appointment</);
    expect(html).toMatch(/href="\/consultation"[^>]*>Request a consultation</);
    expect(html).not.toContain("<ul");
    expect(html).toContain("grid-cols-3");
  });

  it("has two photographs, the second left out on a phone", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={services} />);

    expect(html.match(/<img/g)).toHaveLength(2);
    expect(html).toContain("@max-[560px]/page:hidden");
    expect(html).toContain("glass-badge");
  });

  it("places the tiles as the design does: the photograph on the left, the dark tile over the small photograph, and the list down the right", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={services} />);
    const tile = (marker: string) => html.match(new RegExp(`<div class="[^"]*${marker}[^"]*"`))?.[0] ?? "";

    expect(tile("col-span-2 row-span-2")).not.toBe("");
    expect(tile("bg-ink-2")).toContain("col-start-3 row-start-1");
    expect(tile("scroll-wipe relative col-start-3")).toContain("col-start-3 row-start-2");
    expect(tile("bg-paper-3 p-7")).toContain("col-start-4 row-span-2 row-start-1");
    // Below 1140 px of the page they take their places in turn again.
    for (const marker of ["bg-ink-2", "scroll-wipe relative col-start-3", "bg-paper-3 p-7"]) {
      expect(tile(marker), marker).toContain("@max-[1140px]/page:col-start-auto @max-[1140px]/page:row-start-auto");
    }
  });

  it("takes the one column of a phone with every tile, the wide photograph too, or the grid grows a column that squeezes the rest to nothing", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={services} />);
    const wide = html.match(/<div class="[^"]*col-span-2 row-span-2[^"]*"/)?.[0] ?? "";

    expect(html).toContain("@max-[560px]/page:grid-cols-1");
    expect(wide).toContain("@max-[560px]/page:col-span-1");
  });

  it("reveals its heading and its tiles as they scroll into view", () => {
    expect(findAll(TreatmentsSection({ services }), (element) => element.type === Reveal).length).toBeGreaterThanOrEqual(2);
  });
});

describe("ConsultationBand", () => {
  const html = renderToStaticMarkup(<ConsultationBand />);

  it("says that every treatment starts with a consultation, and links to the request (rule R1)", () => {
    expect(text(html)).toContain("Every treatment starts with a consultation");
    expect(html).toMatch(/<a [^>]*href="\/consultation"[^>]*>Request a consultation</);
    expect(html).toContain('aria-labelledby="consultation-heading"');
  });

  it("states only what the shop itself guarantees: a reference, cash or bank transfer with no card payment, delivery or collection", () => {
    const said = text(html);

    expect(said).toContain("You get a reference to follow it");
    expect(said).toContain("Every request carries a reference you can use to check where it is.");
    expect(said).toContain("Cash or bank transfer");
    expect(said).toContain("There is no card payment on this site.");
    expect(said).toContain("Delivery or collection");
    expect(html.match(/<li[ >]/g)).toHaveLength(3);
  });

  it("makes no claim that the owner has not confirmed", () => {
    for (const claim of ["small batch", "island-wide", "working days", "certif", "award", "dermatolog", "placeholder"]) {
      expect(text(html).toLowerCase()).not.toContain(claim);
    }
  });

  it("slides over the section above it, over a photograph behind a scrim", () => {
    expect(html).toContain("-mt-10");
    expect(html).toContain("bg-slot-dark");
    expect(html).toContain("band-scrim");
    expect(html).toContain("scroll-parallax");
    expect(html).toMatch(/<img[^>]*alt=""/);
  });
});

describe("WhatsAppBand", () => {
  const html = renderToStaticMarkup(<WhatsAppBand />);

  it("asks the design's question and invites a message", () => {
    expect(html).toMatch(/<h2[^>]*>Ask on WhatsApp</);
    expect(text(html)).toContain("A question about a product or a treatment? Send us a message.");
  });

  it("links to the owner's WhatsApp chat with the phone number as its words", () => {
    expect(html).toMatch(new RegExp(`<a [^>]*href="${business.whatsappUrl.replace(/[.?]/g, "\\$&")}"[^>]*>${business.phone}`));
  });

  it("does not promise a reply time, which the owner has not confirmed", () => {
    expect(text(html).toLowerCase()).not.toMatch(/opening hours|within|minutes|hours/);
  });

  it("has no first-round tokens", () => {
    expect(html).not.toMatch(/bg-espresso|champagne|font-display|uppercase/);
  });
});

describe("VisitUs", () => {
  const full: BusinessDetails = {
    email: "hello@example.lk",
    addressLines: ["No. 12, Galle Road", "Colombo 03"],
    openingHours: [
      { days: "Monday - Friday", hours: "9.00 - 18.00" },
      { days: "Sunday", hours: "Closed" },
    ],
  };

  it("is left out when the owner has set neither an address nor opening hours", () => {
    expect(renderToStaticMarkup(<VisitUs details={NOTHING} />)).toBe("");
  });

  it("is left out when only the email is set, because it has nothing to visit", () => {
    expect(renderToStaticMarkup(<VisitUs details={{ ...NOTHING, email: "hello@example.lk" }} />)).toBe("");
  });

  it("shows the address, the opening hours and the email the owner has set, each under its own label", () => {
    const html = renderToStaticMarkup(<VisitUs details={full} />);

    expect(html).toMatch(/<h2[^>]*>Where to find Hale</);
    expect(html).toMatch(/>Address<\/div><div[^>]*>No\. 12, Galle Road/);
    expect(html).toMatch(/>Opening hours<\/div>/);
    expect(html).toMatch(/>Email<\/div>/);
    expect(html).toContain("Colombo 03");
  });

  it("puts each address line on its own line", () => {
    expect(renderToStaticMarkup(<VisitUs details={full} />)).toMatch(/No\. 12, Galle Road<br\/>Colombo 03/);
  });

  it("shows the opening hours as rows, in the order the owner wrote them, the days first", () => {
    const html = renderToStaticMarkup(<VisitUs details={full} />);

    expect(html).toContain("Monday - Friday, 9.00 - 18.00");
    expect(html).toContain("Sunday, Closed");
    expect(html.indexOf("Monday - Friday")).toBeLessThan(html.indexOf("Sunday"));
  });

  it("shows only the hours when there is no address, with no empty Address label", () => {
    const html = renderToStaticMarkup(<VisitUs details={{ ...NOTHING, openingHours: full.openingHours }} />);

    expect(html).toContain("Opening hours");
    expect(html).not.toContain("Address");
  });

  it("shows only the address when there are no hours, with no empty Opening hours label", () => {
    const html = renderToStaticMarkup(<VisitUs details={{ ...NOTHING, addressLines: ["No. 12, Galle Road"] }} />);

    expect(html).toContain("Address");
    expect(html).not.toContain("Opening hours");
  });

  it("has no email line when the owner has not set one, and makes it a link that opens a message when they have", () => {
    expect(renderToStaticMarkup(<VisitUs details={{ ...full, email: null }} />)).not.toContain("mailto:");
    expect(renderToStaticMarkup(<VisitUs details={full} />)).toMatch(/<a [^>]*href="mailto:hello@example\.lk"[^>]*>hello@example\.lk</);
  });

  it("never shows the designs' placeholders, nor a claim the owner has not confirmed", () => {
    const html = renderToStaticMarkup(<VisitUs details={full} />).toLowerCase();

    for (const placeholder of ["placeholder", "no. 00", "colombo 00", "hello@placeholder", "same address", "clinic"]) {
      expect(html).not.toContain(placeholder);
    }
  });
});

// How the sections after the hero meet the scroll (the rules and the looks have their own tests).
describe("the landing page's motion", () => {
  it("reveals each section that is a single block as it scrolls into view", () => {
    const sections = [
      FeaturedProducts({ products: [product(1)] }),
      WhatsAppBand(),
      VisitUs({ details: { ...NOTHING, addressLines: ["No. 12, Galle Road"] } }),
    ];

    for (const section of sections) {
      expect(section, "a section").not.toBeNull();
      expect((section as { type: unknown }).type).toBe(Reveal);
    }
  });

  it("reveals the introduction's tiles, the treatments' tiles and the band's content too", () => {
    for (const tree of [Introduction(), TreatmentsSection({ services: [service(1)] }), ConsultationBand()]) {
      expect(findAll(tree, (element) => element.type === Reveal).length).toBeGreaterThanOrEqual(1);
    }
  });
});
