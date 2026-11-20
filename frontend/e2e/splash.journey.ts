import { expect, test } from "@playwright/test";

import { SITE } from "./support";

// The landing page's splash (the design's full-screen intro with the 3D bottle): once a session, never for someone who asked for
// reduced motion, skipped by a click or any key, and out of the way of the rest of the site. The splash is `#hale-splash`.
const SPLASH = "#hale-splash";

// These waits are for "it does end", not for how fast: the timings are tested in lib/splash.test.ts. On a machine with no graphics
// card (the CI runner) the 3D scene is drawn in software and holds the page up for a second or two at a time, so the cover's timers
// and its key handler can run seconds late.
const ENDS = 15_000;
const ENDS_BY_ITSELF = 20_000;

async function visitor(browser: import("@playwright/test").Browser, options: { reducedMotion?: "reduce" | "no-preference" } = {}) {
  const context = await browser.newContext({ baseURL: SITE, viewport: { width: 1280, height: 900 }, ...options });
  return { context, page: await context.newPage() };
}

test("the splash covers the page on a first visit, any key skips it, and it is not shown again this session", async ({ browser }) => {
  const { context, page } = await visitor(browser);

  await page.goto("/");
  await expect(page.locator(SPLASH)).toBeVisible();
  await expect(page.locator(SPLASH)).toContainText("Click or press any key to skip");

  // It is decoration: hidden from a screen reader, and the page behind it does not scroll meanwhile.
  await expect(page.locator(SPLASH)).toHaveAttribute("aria-hidden", "true");
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("hidden");

  // Any key skips it: it splits open and is gone in about a second.
  await page.keyboard.press("Space");
  await expect(page.locator(SPLASH)).toHaveCount(0, { timeout: ENDS });
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe("");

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

test("the splash goes by itself after four seconds, and a click skips it too", async ({ browser }) => {
  const patient = await visitor(browser);
  await patient.page.goto("/");
  await expect(patient.page.locator(SPLASH)).toBeVisible();
  await expect(patient.page.locator(SPLASH)).toHaveCount(0, { timeout: ENDS_BY_ITSELF });
  await patient.context.close();

  const clicker = await visitor(browser);
  await clicker.page.goto("/");
  await expect(clicker.page.locator(SPLASH)).toBeVisible();
  // The cover's own script has started when it has locked the page's scrolling. The click is made from inside the page, at once: on a
  // slow machine, waiting for the page to say the cover is "stable" can take longer than the cover is on the page (it goes by itself).
  await clicker.page.waitForFunction(() => document.documentElement.style.overflow === "hidden", null, { polling: 50, timeout: 30_000 });
  const clicked = await clicker.page.evaluate(() => {
    const cover = document.getElementById("hale-splash");
    cover?.click();
    return cover !== null;
  });
  expect(clicked, "the cover was still up to be clicked").toBe(true);
  await expect(clicker.page.locator(SPLASH)).toHaveCount(0, { timeout: ENDS });
  await clicker.context.close();
});

test("the hero's own scene waits for the splash to be over", async ({ browser }) => {
  const { context, page } = await visitor(browser);
  // Watch the page itself, all the time, for the one thing that must never happen: the hero panel holding a scene while the cover is
  // still on the page. A check made at one moment would pass or fail by how slowly the page loads (a slow runner can have the whole
  // splash over before the check is made). It also notes that the cover drew its own scene, so the watch is never an empty one.
  await page.addInitScript(() => {
    const seen = window as unknown as { __both: boolean; __coverScene: boolean };
    seen.__both = false;
    seen.__coverScene = false;
    new MutationObserver(() => {
      const cover = document.getElementById("hale-splash");
      if (!cover) return;
      if (cover.querySelector("canvas")) seen.__coverScene = true;
      if (document.querySelector("[data-scene-panel] canvas")) seen.__both = true;
    }).observe(document, { childList: true, subtree: true });
  });

  await page.goto("/");
  await expect(page.locator(SPLASH)).toBeVisible();
  await page.waitForFunction(() => (window as unknown as { __coverScene: boolean }).__coverScene, null, { timeout: 30_000 });

  await page.keyboard.press("Enter");
  await expect(page.locator(SPLASH)).toHaveCount(0, { timeout: ENDS });
  expect(await page.evaluate(() => (window as unknown as { __both: boolean }).__both), "a scene in the hero while the cover was up").toBe(false);
  // Then it is the hero's turn.
  await expect(page.locator("[data-scene-panel] canvas")).toHaveCount(1, { timeout: ENDS });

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
