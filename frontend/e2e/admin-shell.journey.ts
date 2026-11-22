import { expect, test } from "@playwright/test";

import { OWNER, guestContext, ownerContext } from "./support";

// The dashboard's frame and the owner's sign in (redesign step 13): the sign in card says what went wrong in the board's words, the side
// menu's lens glides to the page you are on, and an address that is not one of the dashboard's pages is the dashboard's 404, inside the
// frame, and not the shop's.
test("the owner's sign in explains a mistake, and a wrong password gets the same words as a customer's", async ({ browser }) => {
  const guest = await guestContext(browser);
  const page = await guest.newPage();
  await page.goto("/admin/login");
  await expect(page.getByRole("heading", { level: 1, name: "Owner sign in" })).toBeVisible();

  // Nothing typed: each field says what is missing.
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Enter an email address.")).toBeVisible();
  await expect(page.getByText("Enter your password.")).toBeVisible();

  // A wrong password: one message for the whole form, never saying which part was wrong.
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel("Password", { exact: true }).fill("not-the-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Email or password is incorrect." })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await guest.close();
});

test("the side menu's lens glides to the page, and a path that is not a page is the dashboard's 404 inside the frame", async ({ browser }) => {
  const owner = await ownerContext(browser);
  const page = await owner.newPage();

  // The Overview: the lens is behind the first item.
  await page.goto("/admin");
  const menu = page.getByRole("navigation", { name: "Dashboard" });
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
  await expect(menu.locator("[data-lens]")).toHaveCSS("transform", /matrix\(1, 0, 0, 1, 0, 0\)|none/);

  // Orders is the fourth item, so the lens moves down three rows of 44 px.
  await menu.getByRole("link", { name: "Orders" }).click();
  await expect(page).toHaveURL(/\/admin\/orders/);
  await expect(menu.getByRole("link", { name: "Orders" })).toHaveAttribute("aria-current", "page");
  await expect(menu.locator("[data-lens]")).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 132)", { timeout: 3000 });

  // A path that is not a dashboard page: the 404 is the dashboard's, with the menu around it and no page marked.
  const response = await page.goto("/admin/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "That page is not in the dashboard" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();
  await expect(menu).toBeVisible();
  await expect(menu.locator('[aria-current="page"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Shop skincare" })).toHaveCount(0);
  await page.getByRole("link", { name: "Back to Overview" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await owner.close();
});
