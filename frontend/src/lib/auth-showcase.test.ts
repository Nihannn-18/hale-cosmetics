import { describe, expect, it } from "vitest";

import { BENEFITS, FADE_MS, SLIDE_MS, SLIDE_SLOTS, SLOGAN, benefitFor, dotLabel, isHeld, nextIndex, slotsFrom } from "@/lib/auth-showcase";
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
    expect([0, 1, 2, 3, 4, 5].map((index) => benefitFor(index).key)).toEqual(["orders", "treatments", "bookings", "orders", "treatments", "bookings"]);
  });
});

describe("dotLabel", () => {
  it("says which photograph it shows, counting from 1", () => {
    expect(dotLabel(0, 4)).toBe("Show photograph 1 of 4");
    expect(dotLabel(3, 4)).toBe("Show photograph 4 of 4");
  });
});

describe("isHeld", () => {
  it("holds the slideshow when the visitor paused it, rests the pointer on it or has the keyboard on a control", () => {
    expect(isHeld({ user: true, pointer: false, keyboard: false })).toBe(true);
    expect(isHeld({ user: false, pointer: true, keyboard: false })).toBe(true);
    expect(isHeld({ user: false, pointer: false, keyboard: true })).toBe(true);
  });

  it("lets it run when none of those is so", () => {
    expect(isHeld({ user: false, pointer: false, keyboard: false })).toBe(false);
  });
});
