import { describe, expect, it } from "vitest";

import { BENEFITS, FADE_MS, OWNER_CARDS, OWNER_SLIDE_SLOTS, SHOWCASES, SLIDE_MS, SLIDE_SLOTS, SLOGAN, cardFor, dotLabel, isHeld, nextIndex, slotsFrom } from "@/lib/auth-showcase";
import { PHOTOS } from "@/lib/photos";

describe("the shop's line", () => {
  it("is the landing page's headline, word for word", () => {
    expect(SLOGAN).toBe("Elevating your natural beauty with expert care");
  });
});

describe("the slideshow's photographs", () => {
  it("are the four the developer chose: the leaf-shadow wall, the clay mask, the facial and the ferns, in that order", () => {
    expect(SLIDE_SLOTS).toEqual(["hero", "introMask", "treatmentFacial", "ctaFerns"]);
  });

  it("leave out the amber dropper, the close-up of a face and the consultation room", () => {
    for (const left of ["introDropper", "treatmentLips", "consultation"]) expect(SLIDE_SLOTS).not.toContain(left);
  });

  it("are all real photographs of the site's registry, each with its own file", () => {
    const files = SLIDE_SLOTS.map((slot) => PHOTOS[slot].file);

    expect(new Set(files).size).toBe(SLIDE_SLOTS.length);
  });

  it("stay 7 seconds each with a 1.2 second cross-fade, calm and slow", () => {
    expect(SLIDE_MS).toBe(7000);
    expect(FADE_MS).toBe(1200);
  });
});

describe("the owner's photographs", () => {
  it("are the ferns first, then the leaf-shadow wall and the facial, as the developer chose", () => {
    expect(OWNER_SLIDE_SLOTS).toEqual(["ctaFerns", "hero", "treatmentFacial"]);
  });

  it("are darkened, the customer's are not", () => {
    expect(SHOWCASES.owner.darken).toBe(true);
    expect(SHOWCASES.customer.darken).toBe(false);
  });

  it("belong to the registry, each with its own file", () => {
    expect(new Set(OWNER_SLIDE_SLOTS.map((slot) => PHOTOS[slot].file)).size).toBe(3);
  });
});

describe("slotsFrom", () => {
  it("keeps the order when it starts at the first photograph", () => {
    expect(slotsFrom(0)).toEqual([...SLIDE_SLOTS]);
  });

  it("turns the order round to begin at another photograph, keeping every one", () => {
    expect(slotsFrom(1)).toEqual(["introMask", "treatmentFacial", "ctaFerns", "hero"]);
    expect(slotsFrom(3)).toEqual(["ctaFerns", "hero", "introMask", "treatmentFacial"]);
  });

  it("starts at the first for anything that is not a slide", () => {
    for (const first of [-1, 4, 99, 1.5, Number.NaN]) expect(slotsFrom(first)).toEqual([...SLIDE_SLOTS]);
  });

  it("works on the owner's three photographs too, and counts against three, not four", () => {
    expect(slotsFrom(1, OWNER_SLIDE_SLOTS)).toEqual(["hero", "treatmentFacial", "ctaFerns"]);
    expect(slotsFrom(3, OWNER_SLIDE_SLOTS)).toEqual([...OWNER_SLIDE_SLOTS]);
  });
});

describe("nextIndex", () => {
  it("goes to the next photograph and round to the first after the last", () => {
    expect(nextIndex(0, 4)).toBe(1);
    expect(nextIndex(2, 4)).toBe(3);
    expect(nextIndex(3, 4)).toBe(0);
  });
});

describe("the three cards", () => {
  it("say, in the developer's words, what an account gives the customer", () => {
    expect(BENEFITS.map((benefit) => [benefit.title, benefit.line])).toEqual([
      ["Track your orders", "Follow each one from placed to completed."],
      ["Request treatments", "Once your consultation is recorded as suitable."],
      ["See every booking", "And whether it is confirmed yet."],
    ]);
  });

  it("promise nothing the app does not do: no gateway, message, reward or saving", () => {
    const words = BENEFITS.map((benefit) => `${benefit.title} ${benefit.line}`).join(" ");

    for (const out of [/discount/i, /free/i, /loyalty/i, /points/i, /reward/i, /email/i, /sms/i, /notif/i, /\d/]) expect(words).not.toMatch(out);
  });

  it("go round on a phone, one card a photograph", () => {
    expect([0, 1, 2, 3, 4, 5].map((index) => cardFor(BENEFITS, index).key)).toEqual(["orders", "treatments", "bookings", "orders", "treatments", "bookings"]);
  });
});

describe("the owner's three cards", () => {
  it("say what the dashboard is for, in the words the developer approved", () => {
    expect(OWNER_CARDS.map((card) => [card.title, card.line])).toEqual([
      ["Confirm appointments", "Requests wait for you until you press Confirm."],
      ["Handle orders and invoices", "From placed to paid, in one place."],
      ["Watch your raw materials", "See what is running low."],
    ]);
  });

  it("show nothing private before sign in: no figure, name or count, and no promise of a message or a profit", () => {
    const words = OWNER_CARDS.map((card) => `${card.title} ${card.line}`).join(" ");

    for (const out of [/\d/, /profit/i, /email/i, /sms/i, /notif/i, /customer/i]) expect(words).not.toMatch(out);
  });

  it("go round on a phone, one card a photograph, and the three icons are different", () => {
    expect([0, 1, 2, 3].map((index) => cardFor(OWNER_CARDS, index).key)).toEqual(["appointments", "orders", "materials", "appointments"]);
    expect(new Set(OWNER_CARDS.map((card) => card.icon)).size).toBe(3);
  });

  it("are labelled for a screen reader as what the dashboard is for, the customer's as what an account gives", () => {
    expect(SHOWCASES.owner.cardsLabel).toBe("What the dashboard is for");
    expect(SHOWCASES.customer.cardsLabel).toBe("What an account gives you");
  });
});

describe("dotLabel", () => {
  it("says which photograph it shows, counting from 1", () => {
    expect(dotLabel(0, 4)).toBe("Show photograph 1 of 4");
    expect(dotLabel(3, 4)).toBe("Show photograph 4 of 4");
  });
});

describe("isHeld", () => {
  it("holds the slideshow when the pointer rests on it or the keyboard is on a dot", () => {
    expect(isHeld({ pointer: true, keyboard: false })).toBe(true);
    expect(isHeld({ pointer: false, keyboard: true })).toBe(true);
  });

  it("lets it run when neither is so", () => {
    expect(isHeld({ pointer: false, keyboard: false })).toBe(false);
  });
});
