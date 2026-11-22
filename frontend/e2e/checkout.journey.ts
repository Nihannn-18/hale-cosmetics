import { expect, test } from "@playwright/test";

import { phoneFor, runTag, SITE } from "./support";

// The cart page, the checkout, the confirmation and the tracker in the v2 look (Public-v2-Shopping): the cart's stepper takes a line out by
// going down to nothing, the checkout points out what is missing next to the field and switches between delivery and collection, a
// collection order is told there is no fee and asks for no address, a bank transfer says how it will be paid, and the tracker says
// plainly when it finds nothing. Every price is the API's (rule R7). Drawn with reduced motion asked for, so nothing is half way.
test("a guest changes the cart, is shown what the checkout is missing, collects and pays by transfer, and tracks the order", async ({ browser }) => {
  const tag = runTag();
  const phone = phoneFor(tag);
  const context = await browser.newContext({ baseURL: SITE, viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();

  // The cart page: a product in, two of it, the API's subtotal, and nothing left when the stepper goes to nothing.
  await page.goto("/shop");
  await page.getByRole("button", { name: "Add to cart: Alpha Arbutin Serum" }).click();
  await page.goto("/cart");
  await expect(page.getByRole("heading", { level: 1, name: "Your cart" })).toBeVisible();
  await expect(page.getByText("Rs. 2,000 each")).toBeVisible();
  await page.getByRole("button", { name: "Increase quantity of Alpha Arbutin Serum" }).click();
  await expect(page.getByText("Rs. 4,000").first()).toBeVisible();
  await expect(page.getByText("Delivery calculated at checkout.")).toBeVisible();
  await page.getByRole("button", { name: "Decrease quantity of Alpha Arbutin Serum" }).click();
  await page.getByRole("button", { name: "Decrease quantity of Alpha Arbutin Serum" }).click();
  await expect(page.getByText("Add a serum to get started.")).toBeVisible();
  await page.getByRole("link", { name: "Shop skincare" }).click();
  await expect(page).toHaveURL(/\/shop$/);

  // Back with one in the cart: the checkout says what is missing, next to the field, and nothing was sent.
  await page.getByRole("button", { name: "Add to cart: Alpha Arbutin Serum" }).click();
  await page.goto("/checkout");
  await expect(page.getByRole("heading", { level: 1, name: "Checkout" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Place order" })).toBeEnabled();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText("Enter the name we should ask for.")).toBeVisible();
  await expect(page.getByText("Enter the delivery address.")).toBeVisible();
  await expect(page).toHaveURL(/\/checkout$/);

  // Collection: no address is asked for, and the note says there is no fee and that we call when it is ready (the fee is the API's).
  await page.getByRole("radio", { name: "Collection" }).check({ force: true });
  await expect(page.getByLabel("Delivery address")).toHaveCount(0);
  await expect(page.getByText("No delivery fee. We will call you when it is ready to collect.")).toBeVisible();
  await page.getByRole("radio", { name: "Bank transfer" }).check({ force: true });
  await page.getByLabel("Full name").fill(`Journey Collector ${tag}`);
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Email").fill(`collector-${tag}@example.test`);
  await page.getByLabel("Anything we should know?").fill("Please call after 5.");
  await page.getByRole("button", { name: "Place order" }).click();

  // Confirmed: the reference, the Placed chip, what was ordered, and how the transfer will be paid.
  await expect(page).toHaveURL(/\/checkout\/confirmed/);
  await expect(page.getByRole("heading", { level: 1, name: "Order placed" })).toBeVisible();
  const reference = (await page.locator("div.font-ref").first().innerText()).trim();
  expect(reference).toMatch(/^ORD-/);
  await expect(page.getByText("What you ordered")).toBeVisible();
  await expect(page.getByText("1 × Alpha Arbutin Serum")).toBeVisible();
  await expect(page.getByText(/Bank transfer details|Paying by bank transfer/)).toBeVisible();

  // The tracker: it finds nothing for a wrong phone number and says so calmly, and finds the order for the right one.
  await page.getByRole("link", { name: "Track this order" }).click();
  await expect(page).toHaveURL(/\/track\?ref=ORD-/);
  await expect(page.getByLabel("Reference", { exact: true })).toHaveValue(reference);
  await page.getByLabel("Phone number").fill("0710000000");
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.getByText("We could not find that")).toBeVisible();
  await page.getByLabel("Phone number").fill(phone);
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.getByText("Status: Placed")).toBeAttached();
  await expect(page.getByRole("list").filter({ hasText: "Placed" }).getByText("Not reached yet", { exact: false }).first()).toBeAttached();

  await context.close();
});
