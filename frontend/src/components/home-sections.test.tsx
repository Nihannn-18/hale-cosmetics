import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HeroStep } from "@/components/hero-step";
import { MagneticLink } from "@/components/magnetic-link";
import { Reveal } from "@/components/reveal";
import { findAll } from "@/lib/test-tree";

import { primaryButton, textLink } from "@/components/button-styles";
import {
  FeaturedProducts,
  HomeHero,
  TreatmentsSection,
  TrustPoints,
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

const text = (html: string) => html.replace(/<[^>]+>/g, "");

// The designed landing page at "/" (design/claude-design/.../Hale Landing.dc.html). The designs' placeholders (address, hours,
// testimonials, trust wording, "Rs. 0" prices) are never written into a section: they come from the API or are left out.
describe("HomeHero", () => {
  const html = renderToStaticMarkup(<HomeHero />);

  it("is the page's one heading and says what Hale is, in the design's two lines", () => {
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain("Elevating your");
    expect(html).toContain("natural beauty.");
  });

  it("reads as one sentence, not two words run together", () => {
    const heading = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "";

    expect(text(heading)).toBe("Elevating your natural beauty.");
  });

  it("has the design's small line above the heading and the sentence under it", () => {
    expect(html).toContain("Cosmetics &amp; aesthetics");
    expect(html).toContain("Advanced, personalized aesthetic treatments and expert skincare.");
  });

  it("links to the shop and to the treatments", () => {
    expect(html).toMatch(/<a [^>]*href="\/shop"[^>]*>[\s\S]*?Shop skincare/);
    expect(html).toMatch(/<a [^>]*href="\/treatments"[^>]*>View treatments</);
  });

  it("has one primary button, the shop, and the treatments link is the quieter underlined one", () => {
    const shopLink = html.match(/<a [^>]*href="\/shop"[^>]*>/)?.[0] ?? "";
    const treatmentsLink = html.match(/<a [^>]*href="\/treatments"[^>]*>/)?.[0] ?? "";

    expect(html.split(primaryButton).length - 1).toBe(1);
    expect(shopLink).toContain(primaryButton);
    expect(treatmentsLink).not.toContain(primaryButton);
    expect(treatmentsLink).toContain(textLink);
  });

  it("draws the design's arrow in the shop button, hidden from screen readers", () => {
    const button = html.match(/<a [^>]*href="\/shop"[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? "";

    expect(button).toContain("<svg");
    expect(button).toContain('aria-hidden="true"');
  });

  it("has the script line exactly once on the page: the panel beside it does not add a second", () => {
    expect(html.split("Beauty inspired by real life")).toHaveLength(2);
    expect(html.split("font-script")).toHaveLength(2);
  });

  it("has the 3D panel beside the text, square-ish at every width as in the design", () => {
    expect(html).toContain("data-scene-panel");
    expect(html).toMatch(/data-scene-panel[^>]*class="[^"]*(?<![:\w-])aspect-\[1\/1\.06\]/);
    expect(html).not.toContain("h-[220px]");
    expect(html).not.toContain("<canvas");
  });
});

describe("FeaturedProducts", () => {
  it("is left out when there is nothing to show", () => {
    expect(renderToStaticMarkup(<FeaturedProducts products={[]} />)).toBe("");
  });

  it("has a heading, a link to the whole shop and each product as a link to its page", () => {
    const html = renderToStaticMarkup(<FeaturedProducts products={[product(1), product(2)]} />);

    expect(html).toMatch(/<h2[^>]*>From the shop</);
    expect(html).toMatch(/<a [^>]*href="\/shop"[^>]*>All products</);
    expect(html).toMatch(/<a [^>]*href="\/shop\/1"/);
    expect(html).toMatch(/<a [^>]*href="\/shop\/2"/);
  });

  it("gives each card the design's Add to cart bar", () => {
    const html = renderToStaticMarkup(<FeaturedProducts products={[product(1), product(2)]} />);

    expect(html.match(/>Add to cart<\/button>/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Add to cart: Product 1"');
  });

  it("shows each product's own price, as the API sent it (rule R7)", () => {
    const html = renderToStaticMarkup(<FeaturedProducts products={[product(1)]} />);

    expect(html).toContain("Rs. 2,000");
    expect(html).not.toContain("Rs. 0");
  });

  it("separates the heading from the row with the design's line", () => {
    const html = renderToStaticMarkup(<FeaturedProducts products={[product(1)]} />);

    expect(html).toMatch(/<div class="[^"]*border-b border-hairline[^"]*">[\s\S]*?<h2/);
  });
});

describe("TreatmentsSection", () => {
  const services = [
    service(1, { name: "Consultation", kind: "CONSULTATION", price: "2500.00", durationMinutes: 30 }),
    service(2, { name: "Hydra Facial", price: "15000.00", durationMinutes: 60 }),
    service(3, { name: "Lip Blushing", price: "10000.00", durationMinutes: 90 }),
  ];

  it("says that every treatment begins with a consultation, in the design's words", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={services} />);

    expect(html).toMatch(/<h2[^>]*>Every treatment begins with a consultation\.</);
    expect(html).toContain("We assess your skin first, then recommend what suits it. A requested time is not a booking until we confirm it.");
    expect(html).toContain("Hale Aesthetic");
  });

  it("lists each service with how long it takes and its price from the API", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={services} />);

    expect(html).toContain("Consultation");
    expect(html).toContain("30 min");
    expect(html).toContain("Rs. 2,500");
    expect(html).toContain("Hydra Facial");
    expect(html).toContain("60 min");
    expect(html).toContain("Rs. 15,000");
    expect(html).toContain("90 min");
    expect(html).toContain("Rs. 10,000");
  });

  it("opens a treatment's own page, and the consultation's request form", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={services} />);

    expect(html).toMatch(/<a [^>]*href="\/treatments\/2"[^>]*>[\s\S]*?Hydra Facial/);
    expect(html).toMatch(/<a [^>]*href="\/treatments\/3"[^>]*>[\s\S]*?Lip Blushing/);
    expect(html).not.toContain('href="/treatments/1"');
    expect(html).toMatch(/<a [^>]*href="\/consultation"[^>]*>[\s\S]*?Consultation[\s\S]*?30 min/);
  });

  it("ends with a link to request a consultation", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={services} />);

    expect(html).toMatch(/<a [^>]*href="\/consultation"[^>]*>Request a consultation</);
  });

  it("shows at most six services", () => {
    const many = Array.from({ length: 9 }, (_, index) => service(index + 10, { name: `Treatment number ${index + 10}` }));
    const html = renderToStaticMarkup(<TreatmentsSection services={many} />);

    expect(html.match(/Treatment number \d+/g)).toHaveLength(6);
    expect(html).toContain("Treatment number 10");
    expect(html).toContain("Treatment number 15");
    expect(html).not.toContain("Treatment number 16");
  });

  it("still says what it says, with no list, when the services could not be loaded", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={[]} />);

    expect(html).toMatch(/<h2[^>]*>Every treatment begins with a consultation\./);
    expect(html).toMatch(/href="\/consultation"[^>]*>Request a consultation</);
    expect(html).not.toContain("<ul");
  });

  it("has the design's tonal panel as decoration only, with no caption and no text", () => {
    const html = renderToStaticMarkup(<TreatmentsSection services={services} />);

    expect(html).toMatch(/<div aria-hidden="true"[^>]*class="[^"]*aspect-\[4\/5\]/);
    expect(html.toLowerCase()).not.toContain("placeholder");
  });
});

// The design's four trust points are marked "placeholder wording, to confirm with the owner". Only the two the shop itself
// guarantees are shown: the consultation comes first (rule R1) and checkout takes cash or a bank transfer. "Made in small batches"
// and "dispatch within two working days" are claims only the owner can confirm, so they are not here.
describe("TrustPoints", () => {
  const html = renderToStaticMarkup(<TrustPoints />);

  it("says the consultation comes first and that payment is cash or a bank transfer", () => {
    expect(html).toContain("Consultation first");
    expect(html).toContain("Treatments follow an assessment.");
    expect(html).toContain("Cash or bank transfer");
    expect(html).toContain("Pay the courier or at collection, or by bank transfer.");
  });

  it("makes no claim that the owner has not confirmed", () => {
    const said = text(html).toLowerCase();

    for (const claim of ["small batch", "island-wide", "two working days", "certif", "award", "dermatolog", "placeholder"]) {
      expect(said).not.toContain(claim);
    }
  });

  it("is a list of points", () => {
    expect(html.match(/<li[ >]/g)).toHaveLength(2);
  });
});

describe("WhatsAppBand", () => {
  const html = renderToStaticMarkup(<WhatsAppBand />);

  it("asks the design's question and invites a WhatsApp message", () => {
    expect(html).toContain("Questions about your skin?");
    expect(html).toMatch(/<h2[^>]*>Message us on WhatsApp\.</);
  });

  it("links to the owner's WhatsApp chat and shows the phone number as text", () => {
    expect(html).toMatch(new RegExp(`<a [^>]*href="${business.whatsappUrl.replace(/[.?]/g, "\\$&")}"[^>]*>[\\s\\S]*?Ask on WhatsApp`));
    expect(text(html)).toContain(business.phone);
  });

  it("is the dark band of the design, with the champagne button", () => {
    expect(html).toContain("bg-espresso-900");
    expect(html).toMatch(/<a [^>]*class="[^"]*bg-champagne-500[^"]*"/);
  });

  it("does not promise to reply during opening hours, which the owner has not confirmed", () => {
    expect(text(html).toLowerCase()).not.toContain("opening hours");
  });

  it("draws the design's arrow, hidden from screen readers", () => {
    expect(html).toContain("<svg");
    expect(html).toContain('aria-hidden="true"');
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

  it("shows the address, the contact details and the opening hours the owner has set", () => {
    const html = renderToStaticMarkup(<VisitUs details={full} />);

    expect(html).toMatch(/<h2[^>]*>Visit us</);
    expect(html).toContain("No. 12, Galle Road");
    expect(html).toContain("Colombo 03");
    expect(html).toContain("hello@example.lk");
    expect(html).toContain(business.phone);
    expect(html).toContain("Monday - Friday");
    expect(html).toContain("9.00 - 18.00");
    expect(html).toContain("Sunday");
    expect(html).toContain("Closed");
  });

  it("puts each address line on its own line", () => {
    const html = renderToStaticMarkup(<VisitUs details={full} />);

    expect(html).toMatch(/No\. 12, Galle Road<br\/>Colombo 03/);
  });

  it("shows the opening hours as rows in the order the owner wrote them", () => {
    const html = renderToStaticMarkup(<VisitUs details={full} />);

    expect(html.indexOf("Monday - Friday")).toBeLessThan(html.indexOf("Sunday"));
    expect(html).toContain("Opening hours");
  });

  it("puts the days first and the hours after them in each row", () => {
    const html = renderToStaticMarkup(<VisitUs details={full} />);

    expect(html).toMatch(/<dt[^>]*>Monday - Friday<\/dt><dd>9\.00 - 18\.00<\/dd>/);
    expect(html).toMatch(/<dt[^>]*>Sunday<\/dt><dd>Closed<\/dd>/);
  });

  it("names the address and the contact details by their headings", () => {
    const html = renderToStaticMarkup(<VisitUs details={full} />);

    expect(html).toMatch(/>Address<\/div><div[^>]*>No\. 12, Galle Road/);
    expect(html).toMatch(new RegExp(`>Contact</div><div[^>]*>${business.phone}`));
  });

  it("shows only the hours when there is no address, with no empty Address heading", () => {
    const html = renderToStaticMarkup(<VisitUs details={{ ...NOTHING, openingHours: full.openingHours }} />);

    expect(html).toContain("Opening hours");
    expect(html).not.toContain("Address");
    expect(html).toContain(business.phone);
  });

  it("shows only the address when there are no hours, with no empty Opening hours heading", () => {
    const html = renderToStaticMarkup(<VisitUs details={{ ...NOTHING, addressLines: ["No. 12, Galle Road"] }} />);

    expect(html).toContain("Address");
    expect(html).not.toContain("Opening hours");
  });

  it("has no email line when the owner has not set one", () => {
    const html = renderToStaticMarkup(<VisitUs details={{ ...full, email: null }} />);

    expect(html).not.toContain("mailto:");
    expect(html).not.toContain("@");
  });

  it("makes the email a link that opens a message", () => {
    const html = renderToStaticMarkup(<VisitUs details={full} />);

    expect(html).toMatch(/<a [^>]*href="mailto:hello@example\.lk"[^>]*>hello@example\.lk</);
  });

  it("never shows the designs' placeholders", () => {
    const html = renderToStaticMarkup(<VisitUs details={full} />).toLowerCase();

    for (const placeholder of ["placeholder", "no. 00", "colombo 00", "hello@placeholder"]) {
      expect(html).not.toContain(placeholder);
    }
  });
});

// The motion from the landing design, as it is attached to the sections (the rules and the looks have their own tests).
describe("the landing page's motion", () => {
  it("enters the hero's text in the design's order, with the heading as two lines", () => {
    const steps = findAll(HomeHero(), (element) => element.type === HeroStep).map((element) => element.props.step);

    expect(steps).toEqual(["eyebrow", "lineOne", "lineTwo", "paragraph", "actions", "script"]);
  });

  it("makes the dark Shop skincare button the one that leans toward the pointer, and not the text link beside it", () => {
    const magnetic = findAll(HomeHero(), (element) => element.type === MagneticLink);

    expect(magnetic).toHaveLength(1);
    expect(magnetic[0].props.href).toBe("/shop");
  });

  it("reveals each section after the hero as it scrolls into view", () => {
    const sections = [
      FeaturedProducts({ products: [product(1)] }),
      TreatmentsSection({ services: [service(1)] }),
      TrustPoints(),
      WhatsAppBand(),
      VisitUs({ details: { ...NOTHING, addressLines: ["No. 12, Galle Road"] } }),
    ];

    for (const section of sections) {
      expect(section, "a section").not.toBeNull();
      expect((section as { type: unknown }).type).toBe(Reveal);
    }
  });

  it("does not reveal the hero (it enters with the splash instead)", () => {
    expect(findAll(HomeHero(), (element) => element.type === Reveal)).toHaveLength(0);
  });
});
