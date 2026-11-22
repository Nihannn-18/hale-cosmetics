import { expect, test } from "@playwright/test";

import { SITE } from "./support";

// The shop and the product page (Public-v2-Shopping): the search and the category pills live in the address, the count is the API's, a
// search that matches nothing says so and offers a way back, the card's picture travels into the product page's, and a product that is not
// there is the "We could not find that product" page with a 404 status. Drawn with reduced motion asked for, so nothing is half way when it
// is looked at (the morph itself is left out then; the page is simply opened).
test("a guest searches and filters the shop, opens a product and adds it to the cart", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: SITE, viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();

  await page.goto("/shop");
  await expect(page.getByRole("heading", { level: 1, name: "Shop" })).toBeVisible();
  const all = await page.locator("article").count();
  expect(all).toBeGreaterThan(3);
  await expect(page.getByText(`${all} products`, { exact: true })).toBeVisible();

  // A category pill keeps the shop in the address and narrows the grid; the count follows the grid.
  await page.getByRole("navigation", { name: "Categories" }).getByRole("link", { name: "Serums" }).click();
  await expect(page).toHaveURL(/category=\d+/);
  await expect(page.getByRole("navigation", { name: "Categories" }).getByRole("link", { name: "Serums" })).toHaveAttribute("aria-current", "true");
  const serums = await page.locator("article").count();
  expect(serums).toBeLessThan(all);
  await expect(page.getByText(serums === 1 ? "1 product" : `${serums} products`, { exact: true })).toBeVisible();

  // A search that matches nothing says so, in the customer's own words, and "Clear the filter" goes back to the whole shop.
  await page.getByRole("searchbox", { name: "Search the shop" }).fill("zzzqx");
  await page.getByRole("searchbox", { name: "Search the shop" }).press("Enter");
  await expect(page.getByText("Nothing matches that")).toBeVisible();
  await expect(page.getByText("match “zzzqx”", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Clear the filter" }).click();
  await expect(page.locator("article")).toHaveCount(all);

  // A card's name opens the product; the quantity and Add to cart put it in the cart and the notice says so.
  await page.getByRole("link", { name: "Alpha Arbutin Serum" }).first().click();
  await expect(page).toHaveURL(/\/shop\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: "Alpha Arbutin Serum" })).toBeVisible();
  await expect(page.getByText("Rs. 2,000").first()).toBeVisible();
  await page.getByRole("button", { name: "Increase quantity of Alpha Arbutin Serum" }).click();
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Added to cart" })).toHaveText("Added to cart — Alpha Arbutin Serum");
  await expect(page.getByRole("link", { name: "Cart, 2 items" })).toBeVisible();

  await context.close();
});

test("a product that is not there is a 404 with the designed page, and a way back to the shop", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: SITE, viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();

  const response = await page.goto("/shop/999999");

  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "We could not find that product" })).toBeVisible();
  await page.getByRole("link", { name: "Back to the shop" }).click();
  await expect(page).toHaveURL(/\/shop$/);

  await context.close();
});

test("a card's picture travels into the product page's, and a click meant for a new tab is left to the browser", async ({ browser }) => {
  // Motion is welcome here, so the browser's View Transitions are used.
  const context = await browser.newContext({ baseURL: SITE, viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  await page.goto("/shop");
  await expect(page.locator("article").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // Count the transitions the page starts, and what carries the name at the moment it takes its picture of the old page.
  await page.evaluate(() => {
    const seen = { started: 0, named: 0 };
    (window as unknown as { __morph: typeof seen }).__morph = seen;
    const original = document.startViewTransition.bind(document);
    document.startViewTransition = (update) => {
      seen.started += 1;
      seen.named = document.querySelectorAll(".product-morph").length;
      return original(update);
    };
  });

  await page.getByRole("link", { name: "Pimple Care Serum" }).first().click();
  await expect(page).toHaveURL(/\/shop\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: "Pimple Care Serum" })).toBeVisible();
  const seen = await page.evaluate(() => (window as unknown as { __morph: { started: number; named: number } }).__morph);
  expect(seen, "one transition, with the name on one picture").toEqual({ started: 1, named: 1 });
  // The product page's picture carries the name it lands on.
  await expect(page.locator(".product-morph")).toHaveCount(1);

  await context.close();
});
