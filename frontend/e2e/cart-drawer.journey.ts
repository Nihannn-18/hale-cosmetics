import { expect, test } from "@playwright/test";

import { SITE, skipSplash } from "./support";

// The cart drawer and the "Added to cart" notice (the design's drawer from the header's bag, and the "Add to cart" bar on a card of
// the landing page). Every price in the drawer is the API's: the subtotal is asked of POST /orders/quote, never added up in the page
// (rule R7). It is drawn with reduced motion asked for, so nothing is half way when it is looked at.
test("a guest fills the cart from the landing page, changes it in the drawer and goes to the checkout", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: SITE, viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();

  // Add to cart on a card: the notice says so, and the bag counts it.
  await page.goto("/");
  await page.getByRole("button", { name: "Add to cart: Alpha Arbutin Serum" }).click();
  await expect(page.getByRole("status")).toHaveText("Added to cart — Alpha Arbutin Serum");
  await expect(page.getByRole("link", { name: "Cart, 1 item" })).toBeVisible();

  // The notice goes after a few seconds: nothing is announced then, and the box keeps its words while it fades (it is see-through).
  await expect(page.getByRole("status")).toHaveText("", { timeout: 6000 });
  await expect(page.locator('div[aria-hidden="true"].opacity-0', { hasText: "Added to cart — Alpha Arbutin Serum" })).toHaveCount(1);

  // The bag opens the drawer, which shows the line and the API's subtotal.
  await page.getByRole("link", { name: "Cart, 1 item" }).click();
  const drawer = page.getByRole("dialog", { name: "Your cart" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText("Alpha Arbutin Serum").last()).toBeVisible();
  await expect(drawer.getByText("Rs. 2,000").first()).toBeVisible();
  await expect(drawer.getByText("Delivery calculated at checkout.")).toBeVisible();

  // The quantity changes the subtotal (the API's answer, not a sum in the page), and going down to nothing empties the cart.
  await drawer.getByRole("button", { name: "Increase quantity of Alpha Arbutin Serum" }).click();
  await expect(drawer.getByText("Rs. 4,000").first()).toBeVisible();
  await drawer.getByRole("button", { name: "Decrease quantity of Alpha Arbutin Serum" }).click();
  await drawer.getByRole("button", { name: "Decrease quantity of Alpha Arbutin Serum" }).click();
  await expect(drawer.getByText("Add a serum to get started.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Cart", exact: true })).toBeVisible();

  // Escape closes it and the keyboard goes back to the bag.
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(page.getByRole("link", { name: "Cart", exact: true })).toBeFocused();

  // Put one back, open the drawer again and go to the checkout from it: the drawer is gone on the next page.
  await page.getByRole("button", { name: "Add to cart: Alpha Arbutin Serum" }).click();
  await page.getByRole("link", { name: "Cart, 1 item" }).click();
  await page.getByRole("dialog", { name: "Your cart" }).getByRole("link", { name: "Checkout" }).click();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // On the checkout, which is the cart already, the bag is a plain link to the cart page.
  await page.getByRole("link", { name: "Cart, 1 item" }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await context.close();
});

// With motion allowed, closing is seen: the panel slides out for 450 ms, so it is still on the page just after Escape, and gone a
// moment later. (If the browser closed the dialog itself on Escape, it would vanish at once.)
test("the drawer slides out when it is closed, instead of vanishing", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: SITE, viewport: { width: 1280, height: 900 } });
  await skipSplash(context);
  const page = await context.newPage();

  await page.goto("/");
  await page.getByRole("button", { name: "Add to cart: Alpha Arbutin Serum" }).click();
  await page.getByRole("link", { name: "Cart, 1 item" }).click();
  const drawer = page.getByRole("dialog", { name: "Your cart" });
  await expect(drawer).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(drawer).toBeVisible();
  await expect(drawer).toBeHidden();

  await context.close();
});
