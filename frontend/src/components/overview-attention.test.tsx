import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AttentionCards, OverviewHero } from "@/components/overview-attention";
import { nothingWaiting, somethingWaiting } from "@/lib/overview-data-fixtures";

const DATE = "2026-11-23";

describe("OverviewHero", () => {
  const hero = (attention = somethingWaiting(), minutes = 9 * 60) => renderToStaticMarkup(<OverviewHero attention={attention} date={DATE} minutes={minutes} />);

  it("greets by the hour in Colombo, names the day in full, and says how many things need her", () => {
    const out = hero();

    expect(out).toContain(">Good morning<");
    expect(out).toContain("Monday 23 November 2026");
    expect(out).toContain("9 things need you.");
    expect(renderToStaticMarkup(<OverviewHero attention={somethingWaiting()} date={DATE} minutes={14 * 60} />)).toContain("Good afternoon");
    expect(renderToStaticMarkup(<OverviewHero attention={somethingWaiting()} date={DATE} minutes={19 * 60} />)).toContain("Good evening");
  });

  it("is a section named by its greeting, with the greeting as a heading below the top bar's one h1", () => {
    const out = hero();

    expect(out).toMatch(/<section aria-labelledby="overview-hero"/);
    expect(out).toMatch(/<h2 id="overview-hero"/);
    expect(out).not.toMatch(/<h1/);
  });

  it("shows the total in a fern circle as decoration, since the sentence already says it", () => {
    const out = hero();

    expect(out).toMatch(/aria-hidden="true" class="[^"]*bg-fern text-paper[^"]*"><span[^>]*>9</);
  });

  it("says so calmly, with a tick, when nothing is waiting", () => {
    const out = hero(nothingWaiting());

    expect(out).toContain("You are all caught up. Nothing is waiting for you.");
    expect(out).toContain("M5 12.5 10 17.5 19 7");
    expect(out).not.toContain("things need you");
  });

  it("says that it could not load what is waiting when the answer failed, and shows no number", () => {
    const out = renderToStaticMarkup(<OverviewHero attention={null} date={DATE} minutes={600} />);

    expect(out).toContain("We could not load what is waiting for you.");
    expect(out).not.toContain("bg-fern text-paper");
  });

  it("is a pale fern wash, in the dashboard's own colours", () => {
    expect(hero()).toContain("bg-fern-tint");
  });
});

describe("AttentionCards", () => {
  const cards = (attention = somethingWaiting()) => renderToStaticMarkup(<AttentionCards attention={attention} date={DATE} />);

  it("draws a card for each kind of thing that is waiting and none for a kind with nothing in it", () => {
    const out = cards();

    for (const title of ["Appointment requests", "New orders", "Orders not yet completed", "Unpaid invoices", "Finished but not invoiced", "Raw materials running low"]) {
      expect(out, title).toContain(`>${title}<`);
    }
    expect(out).not.toContain("Finish these appointments");
    expect(out).not.toContain("Out of stock but on the shop");
    expect(out.match(/<section /g)).toHaveLength(6);
  });

  it("draws nothing at all when nothing is waiting, because the greeting already says so", () => {
    expect(cards(nothingWaiting())).toBe("");
  });

  it("says that it could not load when the answer failed", () => {
    expect(renderToStaticMarkup(<AttentionCards attention={null} date={DATE} />)).toContain("We could not load what is waiting for you.");
  });

  it("puts the customers waiting first, then the half-done work, then the money and the stock", () => {
    const out = cards();
    const order = ["Appointment requests", "New orders", "Orders not yet completed", "Unpaid invoices", "Finished but not invoiced", "Raw materials running low"].map((title) => out.indexOf(`>${title}<`));

    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("names each card's count in a pill and says why it matters", () => {
    const out = cards();

    expect(out).toMatch(/Appointment requests<\/h3><span[^>]*>2<\/span>/);
    expect(out).toContain("Customers are waiting for your answer. A request is not a booking until you confirm it.");
    expect(out).toContain("Money still to collect: Rs. 24,400 in all.");
  });

  it("shows each row's who and what, how long it has waited in words, and a button that goes to it", () => {
    const out = cards();

    expect(out).toContain("Nihan · Consultation");
    expect(out).toContain("BKG-000011 · asked for Sat 28 Nov, 9.30");
    expect(out).toContain("sent 5 days ago");
    expect(out).toMatch(/<a[^>]*href="\/admin\/appointments\/11"[^>]*>Review<\/a>/);
    expect(out).toMatch(/<a[^>]*href="\/admin\/orders\/21"[^>]*>Open<\/a>/);
    expect(out).toMatch(/<a[^>]*href="\/admin\/invoices\/31"[^>]*>Record a payment<\/a>/);
    expect(out).toMatch(/<a[^>]*href="\/admin\/orders\/23"[^>]*>Create an invoice<\/a>/);
  });

  it("marks how long it has waited by the chip's tone as well as its words: neutral for a day or two, amber from three, clay from a week", () => {
    const out = cards();
    // Manuthi's request was sent today (calm); Nihan's 5 days ago (watch); the invoice raised 3 weeks ago (urgent).
    expect(out).toMatch(/bg-paper-3[^>]*>sent today</);
    expect(out).toMatch(/bg-amber-tint[^>]*>sent 5 days ago</);
    expect(out).toMatch(/bg-clay-tint[^>]*>raised 3 weeks ago</);
  });

  it("gives a low material no age, and shows its stock against its minimum in its unit", () => {
    const out = cards();
    const low = out.slice(out.indexOf(">Raw materials running low<"));

    expect(low).toContain("Kojic acid");
    expect(low).toContain("120 g left · min 200 g");
    expect(low).not.toMatch(/ago|today/);
    expect(low).toMatch(/<a[^>]*href="\/admin\/materials\?tab=purchases"[^>]*>Record a purchase<\/a>/);
  });

  it("says how many more there are than the rows shown, with a link to all of them, and says nothing when the rows are all of them", () => {
    const out = cards();
    const unpaid = out.slice(out.indexOf(">Unpaid invoices<"), out.indexOf(">Finished but not invoiced<"));

    expect(unpaid).toContain(">2 more<");
    expect(unpaid).toMatch(/<a[^>]*href="\/admin\/invoices\?status=UNPAID"[^>]*>[\s\S]*?See all/);
    const orders = out.slice(out.indexOf(">New orders<"), out.indexOf(">Orders not yet completed<"));
    expect(orders).not.toContain("See all");
    expect(out.match(/See all/g)).toHaveLength(1);
  });

  it("gives every card a tone mark: amber for what waits on a customer or money, clay for stock, fern for orders on their way", () => {
    const out = cards();

    expect(out).toContain("bg-amber");
    expect(out).toContain("bg-clay");
    expect(out).toContain("bg-fern");
  });

  it("makes every button 44 px high on a touch screen", () => {
    expect(cards().match(/pointer-coarse:min-h-11/g)!.length).toBeGreaterThanOrEqual(6);
  });

  it("stacks into one column below 1100 px of the page and shows two above it", () => {
    const out = cards();

    expect(out).toContain("grid-cols-2");
    expect(out).toContain("@max-[1100px]/page:grid-cols-1");
  });

  it("shows no profit or cost figure and uses only the dashboard's look", () => {
    const out = cards() + renderToStaticMarkup(<OverviewHero attention={somethingWaiting()} date={DATE} minutes={600} />);

    for (const word of ["profit", "margin", "cost of goods"]) expect(out.toLowerCase()).not.toContain(word);
    for (const old of ["espresso", "champagne", "ivory", "sand-", "font-display", "uppercase"]) expect(out).not.toContain(old);
  });
});
