import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";

import { SITE, skipSplash } from "./support";

// The landing page's motion, from the design: the hero's text enters when the splash ends, the sections reveal as they scroll into
// view, the prices count up, and the hero's white button leans toward the pointer. All of it stays out of the way of reduced motion and
// of a browser without scripts. Opacity is read from the page's own computed styles, because a faded out element is still "visible"
// to Playwright.
const SPLASH = "#hale-splash";

// These waits are for "it does happen", not for how fast (the timings are tested in the unit tests). On a machine with no graphics card
// (the CI runner) the 3D scene is drawn in software and holds the page up for a second or two at a time, so transitions and timers can
// run seconds late.
const HAPPENS = 15_000;
// The page has started running (a Reveal has mounted and marked the page). A check of what the page's scripts do must not begin
// before that, or on a slow machine it would be looking at a page that cannot do it yet.
const running = (page: Page) => expect(page.locator("html")).toHaveAttribute("data-hydrated", "", { timeout: 30_000 });
// Scrolls (at once, not smoothly) until the top of the element is `gap` px above the bottom edge of the window, and stays there. The
// sections above it arrive as the page loads and push it down, so one scroll worked out from where it was a moment ago can land short;
// this looks again until two looks in a row agree.
const placeFromBottom = (locator: Locator, gap: number) =>
  locator.evaluate(async (element, gap) => {
    const off = () => element.getBoundingClientRect().top - (window.innerHeight - gap);
    for (let attempt = 0, steady = 0; attempt < 60 && steady < 2; attempt += 1) {
      if (Math.abs(off()) < 2) steady += 1;
      else {
        steady = 0;
        window.scrollBy({ top: off(), behavior: "instant" });
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }, gap);
const opacityOf = (locator: Locator) => locator.evaluate((element) => getComputedStyle(element).opacity);

async function visitor(browser: Browser, options: { reducedMotion?: "reduce"; javaScriptEnabled?: boolean; seen?: boolean } = {}) {
  const { seen = true, ...rest } = options;
  const context = await browser.newContext({ baseURL: SITE, viewport: { width: 1280, height: 600 }, ...rest });
  if (seen) await skipSplash(context);
  return { context, page: await context.newPage() };
}

// The part of the first line of the heading that slides up out of its mask, the chip above the heading (the part that fades), and the
// section that is far down the page (the WhatsApp band).
const firstLine = (page: import("@playwright/test").Page) => page.locator("h1 > span > span").first();
const chip = (page: import("@playwright/test").Page) => page.getByText("Skincare and treatments", { exact: true }).locator("..");
// The hero loads inside a Suspense boundary whose stand-in is the same hero without its caption; for a moment after the page has loaded
// both can be in the document, so a check of the hero waits until the real one has taken the stand-in's place.
const heroSettled = (page: import("@playwright/test").Page) => expect(page.locator("section#top")).toHaveCount(1, { timeout: 30_000 });
const band = (page: import("@playwright/test").Page) => page.locator('[data-reveal][aria-labelledby="whatsapp-heading"]');

test("the hero's text waits under the cover and enters as the cover opens", async ({ browser }) => {
  const { context, page } = await visitor(browser, { seen: false });
  // Watch the page, all the time, for the text being held back while the cover is on it. The classes that hold it back are read, not the
  // computed styles: how far a transition has got is only seen when the page happens to be sampled, and a slow machine can miss a
  // state that lasts a few seconds. The chip fades up (opacity-0); a line of the heading waits below its mask (translate-y-full).
  await page.addInitScript(() => {
    const held = window as unknown as { __held: { chip: boolean; line: boolean } };
    held.__held = { chip: false, line: false };
    new MutationObserver(() => {
      if (!document.getElementById("hale-splash")) return;
      const line = document.querySelector("h1 > span > span");
      const chip = [...document.querySelectorAll("span")].find((element) => element.textContent === "Skincare and treatments" && element.children.length === 0)?.parentElement;
      if (line?.className.includes("translate-y-full")) held.__held.line = true;
      if (chip?.className.includes("opacity-0")) held.__held.chip = true;
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  });

  await page.goto("/");
  await expect(page.locator(SPLASH)).toBeVisible();
  // The cover's own script has started when it has locked the page's scrolling; its key handler is on from then.
  await page.waitForFunction(() => document.documentElement.style.overflow === "hidden", null, { timeout: 30_000 });

  // The hero is let go the moment the cover starts to open, so it is seen held while the cover is still closed before the cover is skipped.
  await page.waitForFunction(() => {
    const held = (window as unknown as { __held: { chip: boolean; line: boolean } }).__held;
    return held.chip && held.line;
  }, null, { timeout: 30_000 });
  await page.keyboard.press("Space");
  await expect(page.locator(SPLASH)).toHaveCount(0, { timeout: HAPPENS });
  await heroSettled(page);
  expect(await page.evaluate(() => (window as unknown as { __held: unknown }).__held), "held back while the cover was closed").toEqual({ chip: true, line: true });
  // And now it enters, one part after another: the line slides into its place, the chip and the buttons fade up. It arrives with the
  // splash, so on the board's shorter delays (the headline from 100 ms after the cover opens, not 420 ms after the page loads).
  await expect(firstLine(page)).toHaveClass(/translate-y-0/, { timeout: HAPPENS });
  await expect(firstLine(page)).toHaveClass(/delay-100/);
  await expect.poll(() => opacityOf(chip(page)), { timeout: HAPPENS }).toBe("1");
  await expect.poll(() => opacityOf(page.getByRole("link", { name: /view treatments/i }).locator("..")), { timeout: HAPPENS }).toBe("1");

  await context.close();
});

test("with no splash the hero is simply there", async ({ browser }) => {
  const { context, page } = await visitor(browser);

  await page.goto("/");
  await heroSettled(page);

  await expect(firstLine(page)).toHaveClass(/translate-y-0/);
  await expect(firstLine(page)).not.toHaveClass(/translate-y-full/);
  // On its own it has the page-load delays (the headline from 420 ms).
  await expect(firstLine(page)).toHaveClass(/delay-420/);
  expect(await opacityOf(chip(page))).toBe("1");
  expect(await opacityOf(page.getByRole("link", { name: /view treatments/i }).locator(".."))).toBe("1");
  await context.close();
});

test("a section far down the page waits until it is scrolled into view, and then comes in", async ({ browser }) => {
  const { context, page } = await visitor(browser);

  await page.goto("/");
  await running(page);
  // The sections above the band arrive as the page loads, and the web font changes the size of the text: the layout is settled when
  // both are in. (The placing below also looks again until the band stops moving.)
  await expect(page.locator("#featured-heading")).toBeAttached();
  await expect(page.locator("#treatments-heading")).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
  await expect(band(page)).toHaveAttribute("data-reveal", "pending");
  expect(await opacityOf(band(page))).toBe("0");

  // A section only counts as in view when it is clear of the bottom 8 percent of the screen: with its top 20 px up from the bottom
  // edge it is on screen but still waits, and a little further up it comes in.
  await placeFromBottom(band(page), 20);
  await page.waitForTimeout(500);
  await expect(band(page)).toHaveAttribute("data-reveal", "pending");
  await placeFromBottom(band(page), 300);
  await expect(band(page)).toHaveAttribute("data-reveal", "shown");
  await expect.poll(() => opacityOf(band(page)), { timeout: HAPPENS }).toBe("1");

  await context.close();
});

test("once the page is running, a section far down keeps waiting even past the five seconds the safety allows", async ({ browser }) => {
  const { context, page } = await visitor(browser);

  await page.goto("/");
  await running(page);
  await expect(band(page)).toHaveAttribute("data-reveal", "pending");
  await page.waitForTimeout(6500);
  // The safety is only for a page whose scripts never started; this one did, so the section still waits for its moment.
  expect(await opacityOf(band(page))).toBe("0");
  await band(page).scrollIntoViewIfNeeded();
  await expect(band(page)).toHaveAttribute("data-reveal", "shown");

  await context.close();
});

test("someone who has asked for reduced motion finds every section in place at once", async ({ browser }) => {
  const { context, page } = await visitor(browser, { reducedMotion: "reduce" });

  await page.goto("/");

  for (const section of await page.locator("[data-reveal]").all()) expect(await opacityOf(section)).toBe("1");
  expect(await opacityOf(band(page))).toBe("1");
  await context.close();
});

test("a browser without scripts finds every section in place too", async ({ browser }) => {
  const { context, page } = await visitor(browser, { javaScriptEnabled: false });

  await page.goto("/");

  await expect(band(page)).toHaveAttribute("data-reveal", "pending");
  expect(await opacityOf(band(page))).toBe("1");
  await context.close();
});

test("if the page's scripts never start, a waiting section still appears after a few seconds", async ({ browser }) => {
  const { context, page } = await visitor(browser);
  await context.route(/\/_next\/static\/.*\.js/, (route) => route.abort());

  await page.goto("/", { waitUntil: "domcontentloaded" });

  await expect(band(page)).toHaveAttribute("data-reveal", "pending");
  expect(await opacityOf(band(page))).toBe("0");
  await expect.poll(() => opacityOf(band(page)), { timeout: 20_000 }).toBe("1");
  await context.close();
});

test("the prices count up from nothing to the API's price when they scroll into view, and end exactly on it", async ({ browser }) => {
  // What the price is, with reduced motion (no counting).
  const calm = await visitor(browser, { reducedMotion: "reduce" });
  await calm.page.goto("/");
  await running(calm.page);
  const price = calm.page.locator('[aria-labelledby="featured-heading"] li').first().getByText(/^Rs\. /);
  const final = (await price.textContent()) ?? "";
  expect(final).toMatch(/^Rs\. [\d,]+(\.\d\d)?$/);
  // And it stays that: scrolled into view, with reduced motion, the price is never rewritten.
  await price.evaluate((element) => {
    const seen: string[] = [];
    (window as unknown as { __seen: string[] }).__seen = seen;
    new MutationObserver(() => seen.push(element.textContent ?? "")).observe(element, { childList: true, characterData: true, subtree: true });
  });
  await price.scrollIntoViewIfNeeded();
  await calm.page.waitForTimeout(1300);
  expect(await calm.page.evaluate(() => (window as unknown as { __seen: string[] }).__seen)).toEqual([]);
  await calm.context.close();

  // The same price, counted. A short window keeps the shop row below the fold until it is scrolled to.
  const { context, page } = await visitor(browser);
  await page.goto("/");
  await running(page);
  const counted = page.locator('[aria-labelledby="featured-heading"] li').first().getByText(/^Rs\. /);
  await counted.evaluate((element) => {
    const seen: string[] = [];
    (window as unknown as { __seen: string[] }).__seen = seen;
    new MutationObserver(() => seen.push(element.textContent ?? "")).observe(element, { childList: true, characterData: true, subtree: true });
  });

  // A visitor scrolls some time after the page has loaded, so the count has to measure its own time and not the page's.
  await page.waitForTimeout(1500);
  await counted.scrollIntoViewIfNeeded();
  // The price already says its final text before it counts, so wait until the count has been seen to finish (it starts when the page
  // has started and the price is in view).
  const lastSeen = () => page.evaluate(() => (window as unknown as { __seen: string[] }).__seen.at(-1));
  await expect.poll(lastSeen, { timeout: HAPPENS }).toBe(final);
  const seen = await page.evaluate(() => (window as unknown as { __seen: string[] }).__seen);
  const rupees = seen.map((text) => Number(text.replace(/\.\d\d$/, "").replace(/[^\d]/g, "")));

  expect(seen[0], "it starts from nothing").toBe("Rs. 0");
  expect(seen.at(-1), "and ends on the API's own text").toBe(final);
  expect(seen.length, "with steps in between").toBeGreaterThan(3);
  expect(rupees, "never going back down").toEqual([...rupees].sort((a, b) => a - b));
  await context.close();
});

test("the hero's white button leans toward the pointer and comes back, and stays put for reduced motion", async ({ browser }) => {
  const { context, page } = await visitor(browser);
  await page.goto("/");
  await running(page);
  // The hero loads inside a Suspense boundary: it is the real one, and has taken its handlers, only once the stand-in has gone.
  await heroSettled(page);
  const button = page.getByRole("link", { name: /shop skincare/i }).first();
  // How far the button has leaned across, in pixels (0 when it has not).
  const leaning = () =>
    button.evaluate((element) => {
      const translate = getComputedStyle(element).translate;
      return translate === "none" ? 0 : parseFloat(translate);
    });

  // The button's width changes when the web font arrives, so it is measured after that, and just before the pointer goes to its edge.
  await page.evaluate(() => document.fonts.ready);
  // The hero is taller than the window, so the button is brought into view first (the pointer has to be on it to lean it).
  await button.scrollIntoViewIfNeeded();
  expect(await leaning()).toBe(0);
  const box = (await button.boundingBox())!;
  // The pointer is moved about its edge until the button answers: a move made before the page has taken hold of the button is lost.
  let nudge = 0;
  await expect
    .poll(
      async () => {
        nudge = 1 - nudge;
        await page.mouse.move(box.x + box.width - 1 - nudge, box.y + box.height / 2);
        return leaning();
      },
      { timeout: HAPPENS },
    )
    .toBeGreaterThan(2);
  expect(await leaning()).toBeLessThanOrEqual(3.5);

  await page.mouse.move(box.x - 40, box.y - 40);
  await expect.poll(leaning).toBe(0);
  await context.close();

  const calm = await visitor(browser, { reducedMotion: "reduce" });
  await calm.page.goto("/");
  await running(calm.page);
  await heroSettled(calm.page);
  const still = calm.page.getByRole("link", { name: /shop skincare/i }).first();
  await still.scrollIntoViewIfNeeded();
  const stillBox = (await still.boundingBox())!;
  await calm.page.mouse.move(stillBox.x + stillBox.width - 1, stillBox.y + stillBox.height / 2);
  await calm.page.waitForTimeout(400);
  expect(await still.evaluate((element) => getComputedStyle(element).translate)).toBe("none");
  await calm.context.close();
});
