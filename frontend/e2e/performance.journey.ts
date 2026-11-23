import { appendFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

import { OWNER_STATE, SITE, ownerApi, skipSplash } from "./support";

// Page weight and first paint (docs/redesign/build-plan.md, step 20). Each page is loaded cold in a fresh browser at the phone's width, as a
// visitor on a mobile connection would meet it, and what it cost is read from the browser's own timeline: the bytes that crossed the wire
// (compressed, as the server sent them) by kind, when the first thing was drawn (first contentful paint) and when the biggest thing was
// (largest contentful paint). The budgets are the measured figures with room above them, so a page that gets heavy by a photograph or a
// library fails here. PERF_LOG=some/file.jsonl also writes one line for each page, to see the numbers.
//
// What this cannot prove: it runs on this machine over localhost, with no throttling, so the times are small and only the bytes are a fair
// measure of what a phone would wait for. The real network is measured on the deployed site (docs/07).
const KB = 1024;

type Weight = { page: string; total: number; script: number; style: number; image: number; font: number; other: number; fcp: number; lcp: number };

async function measure(page: Page, name: string, path: string, settleMs = 0): Promise<Weight> {
  await page.goto(path, { waitUntil: "load" });
  // Let the lazy pictures and the late scripts arrive, as they would for someone who stays on the page. A page that fetches more once it has
  // settled (the log in's slideshow brings its other three photographs after 1.5 s) says how long to wait.
  await page.waitForLoadState("networkidle");
  if (settleMs) await page.waitForTimeout(settleMs);
  const result = await page.evaluate(
    () =>
      new Promise<{ resources: { name: string; type: string; size: number }[]; navigation: number; fcp: number; lcp: number }>((resolve) => {
        const resources = performance.getEntriesByType("resource").map((entry) => {
          const timing = entry as PerformanceResourceTiming;
          return { name: timing.name, type: timing.initiatorType, size: timing.transferSize || timing.encodedBodySize };
        });
        const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
        const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
        let lcp = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) lcp = Math.max(lcp, entry.startTime);
        }).observe({ type: "largest-contentful-paint", buffered: true });
        // The observer delivers what it has buffered at once.
        setTimeout(() => resolve({ resources, navigation: navigation?.transferSize || navigation?.encodedBodySize || 0, fcp, lcp }), 300);
      }),
  );

  const by = (test: (resource: { name: string; type: string }) => boolean) => result.resources.filter(test).reduce((sum, resource) => sum + resource.size, 0);
  const script = by((resource) => /\.js(\?|$)/.test(resource.name));
  const style = by((resource) => /\.css(\?|$)/.test(resource.name));
  const font = by((resource) => /\.(woff2?|ttf|otf)(\?|$)/.test(resource.name));
  const image = by((resource) => resource.type === "img" || /\/_next\/image|\/media\/|\/photos\/|\.(png|jpe?g|webp|avif|svg)(\?|$)/.test(resource.name));
  const total = result.navigation + result.resources.reduce((sum, resource) => sum + resource.size, 0);
  const weight = { page: name, total, script, style, image, font, other: total - script - style - font - image - 0, fcp: result.fcp, lcp: result.lcp };
  if (process.env.PERF_LOG) appendFileSync(process.env.PERF_LOG, JSON.stringify({ ...weight, path }) + "\n");
  return weight;
}

// Figures in kilobytes and milliseconds. The measured numbers are in docs/05 (the decision log, redesign step 20).
// Measured on 2026-11-23 at 390 px: the landing page 409 KB, the shop 271, a product 260, the treatments 268, the owner's overview 322 and
// products 335 (scripts 158 to 226, styles 19, fonts 44, pictures 46 to 168). The budgets are about half as much again, and the times are
// generous because a localhost run draws in tens of milliseconds: they catch a page that stops painting early, not a slow phone.
const BUDGETS: Record<string, { total: number; script: number; image: number; fcp: number; lcp: number }> = {
  "the landing page": { total: 650, script: 280, image: 300, fcp: 1000, lcp: 1500 },
  "the shop": { total: 450, script: 260, image: 120, fcp: 1000, lcp: 1500 },
  "a product": { total: 450, script: 260, image: 120, fcp: 1000, lcp: 1500 },
  "the treatments": { total: 450, script: 260, image: 130, fcp: 1000, lcp: 1500 },
  "the owner's overview": { total: 520, script: 340, image: 120, fcp: 1000, lcp: 1500 },
  "the owner's products": { total: 540, script: 340, image: 120, fcp: 1000, lcp: 1500 },
  // The customer's log in and create-an-account pages carry the slideshow's four photographs (the other three arrive after 1.5 s).
  // Measured on 2026-11-23 at 390 px: 416 and 413 KB (scripts 224, styles 20, pictures 144, fonts 44).
  "the customer's log in": { total: 620, script: 280, image: 220, fcp: 1000, lcp: 1500 },
  "creating an account": { total: 620, script: 280, image: 220, fcp: 1000, lcp: 1500 },
  // The owner's sign in has three photographs and the dark frame. Measured on 2026-11-23 at 390 px: 385 KB (scripts 224, styles 20, pictures 116, fonts 44).
  "the owner's sign in": { total: 580, script: 280, image: 180, fcp: 1000, lcp: 1500 },
};

const PAGES: [string, string, "public" | "owner", number?][] = [
  ["the landing page", "/", "public"],
  ["the shop", "/shop", "public"],
  ["a product", "/shop/__PRODUCT__", "public"],
  ["the treatments", "/treatments", "public"],
  ["the owner's overview", "/admin", "owner"],
  ["the owner's products", "/admin/products", "owner"],
  ["the customer's log in", "/account/login", "public", 2500],
  ["creating an account", "/account/register", "public", 2500],
  ["the owner's sign in", "/admin/login", "public", 2500],
];

let productId = 1;

test.beforeAll(async () => {
  const { api } = await ownerApi();
  const products = (await (await api.get("/api/v1/products?size=1")).json()) as { items: { id: number }[] };
  productId = products.items[0].id;
});

for (const [name, path, who, settle] of PAGES) {
  test(`${name} stays within its weight and paints early`, async ({ browser }) => {
    const context = await browser.newContext({
      baseURL: SITE,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      ...(who === "owner" ? { storageState: OWNER_STATE } : {}),
    });
    if (who === "public") await skipSplash(context);
    const page = await context.newPage();
    const weight = await measure(page, name, path.replace("__PRODUCT__", String(productId)), settle);
    await context.close();

    const budget = BUDGETS[name];
    console.log(
      `${name}: ${Math.round(weight.total / KB)} KB (scripts ${Math.round(weight.script / KB)}, styles ${Math.round(weight.style / KB)}, images ${Math.round(weight.image / KB)}, fonts ${Math.round(weight.font / KB)}), first paint ${Math.round(weight.fcp)} ms, largest ${Math.round(weight.lcp)} ms`,
    );
    expect(weight.fcp, "the page drew something").toBeGreaterThan(0);
    if (budget) {
      expect(weight.total / KB, `${name} weighs more than ${budget.total} KB`).toBeLessThanOrEqual(budget.total);
      expect(weight.script / KB, `${name} sends more than ${budget.script} KB of scripts`).toBeLessThanOrEqual(budget.script);
      expect(weight.image / KB, `${name} sends more than ${budget.image} KB of pictures`).toBeLessThanOrEqual(budget.image);
      expect(weight.fcp, `${name} draws its first thing after more than ${budget.fcp} ms`).toBeLessThanOrEqual(budget.fcp);
      expect(weight.lcp, `${name} draws its largest thing after more than ${budget.lcp} ms`).toBeLessThanOrEqual(budget.lcp);
    }
  });
}
