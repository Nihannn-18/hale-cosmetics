import { expect, test } from "@playwright/test";

import { SITE } from "./support";

// The landing page's splash (the design's full-screen intro with the 3D bottle, a graphite cover of two halves that slide apart): once a
// session, never for someone who asked for reduced motion, skipped by a click or any key, and out of the way of the rest of the site. The
// hero arrives as the cover opens. The splash is `#hale-splash`.
const SPLASH = "#hale-splash";

// These waits are for "it does end", not for how fast: the timings are tested in lib/splash.test.ts. On a machine with no graphics
// card (the CI runner) the 3D scene is drawn in software and holds the page up for a second or two at a time, so the cover's timers
// and its key handler can run seconds late.
const ENDS = 15_000;

async function visitor(browser: import("@playwright/test").Browser, options: { reducedMotion?: "reduce" | "no-preference" } = {}) {
  const context = await browser.newContext({ baseURL: SITE, viewport: { width: 1280, height: 900 }, ...options });
  return { context, page: await context.newPage() };
}

test("the splash covers the page on a first visit, any key skips it, and it is not shown again this session", async ({ browser }) => {
  const { context, page } = await visitor(browser);
  // The page's clock is held still until the cover has been checked, then moved by hand: the cover ends by itself 4 s after it starts, and on
  // a slow runner (software drawing of the 3D scene) the real four seconds can pass before the first check, so a check made in real time
  // would sometimes find the splash already over (it failed twice in a row on CI that way).
  const start = Date.now();
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 1000);

  await page.goto("/");
  await expect(page.locator(SPLASH)).toBeVisible();
  // The board's cover is two graphite halves and the bottle (it has no caption).
  await expect(page.locator(`${SPLASH} [data-splash-half]`)).toHaveCount(2);

  // It is decoration: hidden from a screen reader, and the page behind it does not scroll meanwhile.
  await expect(page.locator(SPLASH)).toHaveAttribute("aria-hidden", "true");
  // The cover's own script has started when it has locked the page's scrolling; its key handler is on from then.
  await page.waitForFunction(() => document.documentElement.style.overflow === "hidden", null, { polling: 50, timeout: 30_000 });
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("hidden");

  // Any key skips it: it splits open and is gone in about a second (a skip takes 0.9 s).
  await page.keyboard.press("Space");
  await page.clock.runFor(1000);
  await expect(page.locator(SPLASH)).toHaveCount(0, { timeout: ENDS });
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");
  await page.clock.resume();

  // The page was under it all the time.
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect((await context.cookies()).some((cookie) => cookie.name === "hale-splash-seen")).toBe(true);

  // Not again this session: not on a reload, and not even in the page the server sends.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(SPLASH)).toHaveCount(0);
  const html = await (await context.request.get(SITE + "/")).text();
  expect(html).not.toContain("hale-splash");

  await context.close();
});

test("the splash goes by itself after four seconds, and a key or a click skips it at once", async ({ browser }) => {
  // The page's clock is held still and moved by hand, so the answer does not depend on how slowly this machine draws the 3D scene (waiting
  // cannot tell a skip from the splash going by itself: a slow runner needs generous waits, and the splash ends by itself after 4 seconds
  // whatever happens). The cover ends 4 s after it starts, and a skip takes 0.9 s.
  for (const how of ["nothing", "a key", "a click"] as const) {
    const { context, page } = await visitor(browser);
    // Frozen before the page loads, so that no timer of the cover's can fire early on a slow machine.
    const start = Date.now();
    await page.clock.install({ time: start });
    await page.clock.pauseAt(start + 1000);
    await page.goto("/");
    await expect(page.locator(SPLASH)).toBeVisible();
    // The cover's own script has started when it has locked the page's scrolling; its key handler is on from then.
    await page.waitForFunction(() => document.documentElement.style.overflow === "hidden", null, { polling: 50, timeout: 30_000 });

    if (how === "a key") await page.keyboard.press("Space");
    if (how === "a click") await page.evaluate(() => document.getElementById("hale-splash")?.click());

    await page.clock.runFor(1000);
    const afterOneSecond = await page.locator(SPLASH).count();
    await page.clock.runFor(4000);
    const afterFiveSeconds = await page.locator(SPLASH).count();

    if (how === "nothing") expect(afterOneSecond, "still up after one second").toBe(1);
    else expect(afterOneSecond, `${how} skips it within a second`).toBe(0);
    expect(afterFiveSeconds, `gone by five seconds after ${how}`).toBe(0);
    await context.close();
  }
});

test("the hero arrives as the cover opens, not after the cover has gone", async ({ browser }) => {
  const { context, page } = await visitor(browser);
  // The page's clock is held and moved by hand (the cover opens at 3.1 s and is gone at 4.0 s), so the answer does not depend on how
  // slowly this machine draws the 3D scene.
  const start = Date.now();
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start + 1000);
  await page.goto("/");
  await expect(page.locator(SPLASH)).toBeVisible();
  await page.waitForFunction(() => document.documentElement.style.overflow === "hidden", null, { polling: 50, timeout: 30_000 });
  const line = page.locator("h1 > span > span").first();

  // Held below its mask while the cover is closed.
  await page.clock.runFor(2000);
  await expect(line).toHaveClass(/translate-y-full/);
  await expect(page.locator(SPLASH)).toHaveCount(1);
  // The cover starts to split at 3.1 s; the hero is let go with it, under the splash's last 900 ms, on the shorter delays of the board.
  await page.clock.runFor(1300);
  await expect(page.locator(SPLASH)).toHaveCount(1);
  await expect(line).toHaveClass(/translate-y-0/);
  await expect(line).toHaveClass(/delay-100/);
  await page.clock.runFor(1000);
  await expect(page.locator(SPLASH)).toHaveCount(0);

  await context.close();
});

test("the hero is a photograph with no 3D scene of its own: the only scene is the cover's, and it goes with the cover", async ({ browser }) => {
  const { context, page } = await visitor(browser);
  // Watch the page itself, all the time, for the one thing that must never happen: a scene outside the cover. A check made at one moment
  // would pass or fail by how slowly the page loads. It also notes that the cover drew its own scene, so the watch is never an empty one.
  await page.addInitScript(() => {
    const seen = window as unknown as { __outside: boolean; __coverScene: boolean };
    seen.__outside = false;
    seen.__coverScene = false;
    new MutationObserver(() => {
      const cover = document.getElementById("hale-splash");
      if (cover?.querySelector("canvas")) seen.__coverScene = true;
      for (const canvas of document.querySelectorAll("canvas")) if (!cover?.contains(canvas)) seen.__outside = true;
    }).observe(document, { childList: true, subtree: true });
  });

  await page.goto("/");
  await expect(page.locator(SPLASH)).toBeVisible();
  await page.waitForFunction(() => (window as unknown as { __coverScene: boolean }).__coverScene, null, { timeout: 30_000 });

  await page.keyboard.press("Enter");
  await expect(page.locator(SPLASH)).toHaveCount(0, { timeout: ENDS });
  expect(await page.evaluate(() => (window as unknown as { __outside: boolean }).__outside), "a scene outside the cover").toBe(false);
  // The hero's photograph is what is left, and nothing is drawn with WebGL.
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator("section#top img")).toHaveCount(1);

  await context.close();
});

test("someone who has asked for reduced motion never sees the splash", async ({ browser }) => {
  const { context, page } = await visitor(browser, { reducedMotion: "reduce" });

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(SPLASH)).toHaveCount(0);
  // It never started, so it never left its mark.
  expect((await context.cookies()).some((cookie) => cookie.name === "hale-splash-seen")).toBe(false);

  await context.close();
});

test("a browser without JavaScript is not stuck behind the cover", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: SITE, viewport: { width: 1280, height: 900 }, javaScriptEnabled: false });
  const page = await context.newPage();

  await page.goto("/");
  // The server drew the cover (it is in the page), but nothing could ever take it away, so it is not displayed.
  await expect(page.locator(SPLASH)).toHaveCount(1);
  await expect(page.locator(SPLASH)).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: /shop skincare/i }).first().click();
  await expect(page).toHaveURL(/\/shop/);

  await context.close();
});

test("only the landing page has a splash", async ({ browser }) => {
  const { context, page } = await visitor(browser);

  for (const path of ["/shop", "/treatments", "/track"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(SPLASH)).toHaveCount(0);
  }

  await context.close();
});
