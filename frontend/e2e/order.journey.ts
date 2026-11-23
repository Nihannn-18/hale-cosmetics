import { expect, test } from "@playwright/test";

import { guestContext, ownerContext, phoneFor, runTag } from "./support";

// Journey 1: order a product as a guest. A visitor with no account picks a serum, checks out for delivery, and gets a
// reference. The price they see is the server's (rule R7): the serum plus the delivery fee the API is configured with. The
// owner then takes the order from Placed to Completed, and the guest can follow it on the Track page with the reference and
// their phone number.
test("a guest orders a serum and the owner takes the order to Completed", async ({ browser }) => {
  const tag = runTag();
  const phone = phoneFor(tag);

  const guest = await guestContext(browser);
  const page = await guest.newPage();

  // Browse and add to the cart.
  await page.goto("/shop");
  await page.getByRole("link", { name: /Alpha Arbutin Serum/ }).first().click();
  await expect(page).toHaveURL(/\/shop\/\d+$/);
  await page.getByRole("button", { name: "Add to cart" }).click();

  await page.goto("/cart");
  await expect(page.getByText("Alpha Arbutin Serum").last()).toBeVisible();
  await page.getByRole("link", { name: "Checkout" }).click();

  // Check out as a guest, for delivery, paying cash.
  await expect(page).toHaveURL(/\/checkout$/);
  await page.getByLabel("Full name").fill(`Journey Guest ${tag}`);
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Email").fill(`guest-${tag}@example.test`);
  await page.getByLabel("Delivery address").fill("12 Galle Road, Panadura");

  // The total is the server's: Rs. 2,000 for the serum and Rs. 450 flat delivery (the fee the test API runs with).
  await expect(page.getByText("Rs. 2,450")).toBeVisible();
  await page.getByRole("button", { name: "Place order" }).click();

  await expect(page).toHaveURL(/\/checkout\/confirmed/);
  await expect(page.getByRole("heading", { name: "Order placed" })).toBeVisible();
  const reference = (await page.locator("div.font-ref").first().innerText()).trim();
  expect(reference).toMatch(/^ORD-/);

  // The guest finds the order again with the reference and the phone number.
  await page.goto("/track");
  await page.getByLabel("Reference", { exact: true }).fill(reference);
  await page.getByLabel("Phone number").fill(phone);
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.getByText(reference)).toBeVisible();
  await expect(page.getByText("Status: Placed")).toBeVisible();
  await expect(page.getByText("Rs. 2,450")).toBeVisible();

  // The owner finds the order in the dashboard and moves it forward: Placed, Confirmed, Dispatched (delivery), Completed.
  const owner = await ownerContext(browser);
  const dashboard = await owner.newPage();
  await dashboard.goto("/admin/orders");
  await dashboard.getByRole("link", { name: reference }).click();
  // The list has its own buttons now, so wait until the order itself is open before pressing the order's.
  await expect(dashboard).toHaveURL(/\/admin\/orders\/\d+$/);
  await expect(dashboard.getByText(reference, { exact: true })).toBeVisible();
  await expect(dashboard.getByText(`Journey Guest ${tag}`, { exact: true })).toBeVisible();

  for (const [button, done] of [
    ["Confirm order", "Order confirmed"],
    ["Mark dispatched", "Order marked dispatched"],
    ["Mark as completed", "Order marked completed"],
  ] as const) {
    await dashboard.getByRole("button", { name: button }).click();
    await expect(dashboard.getByRole("status").filter({ hasText: done })).toBeVisible();
  }

  // The guest sees the order has been completed.
  await page.goto("/track");
  await page.getByLabel("Reference", { exact: true }).fill(reference);
  await page.getByLabel("Phone number").fill(phone);
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.getByText("Status: Completed")).toBeVisible();

  await guest.close();
  await owner.close();
});
