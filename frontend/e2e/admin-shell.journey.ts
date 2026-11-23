import { expect, test, type Page } from "@playwright/test";

import { OWNER, OWNER_STATE, SITE, guestContext, ownerApi, ownerContext, placeGuestOrder, runTag } from "./support";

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

// The side menu's counts (decided with the developer on 2026-11-23): what waits on each page, beside its name, kept true while the owner moves about
// without the page being loaded again.
type Summary = { ordersAwaitingConfirmation: number };

test("the menu counts the orders that wait, and the count changes when the owner moves to another page, with no reload", async ({ browser }) => {
  const { api } = await ownerApi();
  const read = async () => ((await (await api.get("/api/v1/admin/summary")).json()) as Summary).ordersAwaitingConfirmation;
  const owner = await ownerContext(browser);
  const page = await owner.newPage();
  await page.goto("/admin/customers");
  const menu = page.getByRole("navigation", { name: "Dashboard" });
  const orders = menu.getByRole("link", { name: "Orders" });

  // The API's own figure is what the menu says (a screen reader hears it as the link's description, so the link keeps its name).
  const before = await read();
  await expect(orders).toHaveAccessibleName("Orders");
  if (before > 0) await expect(orders).toHaveAccessibleDescription(`${before} to confirm`);
  else await expect(orders).not.toHaveAttribute("aria-describedby");

  // A new order arrives while the page stays open; the next move inside the dashboard brings the new count, and the page was not reloaded.
  await page.evaluate(() => ((window as unknown as { stayedOpen: boolean }).stayedOpen = true));
  await placeGuestOrder(runTag());
  await menu.getByRole("link", { name: "Appointments" }).click();
  await expect(page).toHaveURL(/\/admin\/appointments/);
  await expect(orders).toHaveAccessibleDescription(`${before + 1} to confirm`);
  expect(await page.evaluate(() => (window as unknown as { stayedOpen?: boolean }).stayedOpen)).toBe(true);
  await owner.close();
});

// A card of the search page: the box with that heading (a card is a plain section, not a named region).
function resultsCard(page: Page, title: string) {
  return page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: title, exact: true }) });
}

// The search box (the same day): a reference, a name, a phone or an email typed once is asked of the orders, the invoices and the customers.
test("the top bar's search finds an order, its invoice and its customer, each a link to its page", async ({ browser }) => {
  const tag = runTag();
  const placed = await placeGuestOrder(tag);
  const { api } = await ownerApi();
  const found = (await (await api.get(`/api/v1/admin/orders?q=${placed.reference}`)).json()) as { items: { id: number }[] };
  const orderId = found.items[0].id;
  // The write goes through a session of its own: the API's CSRF token changes after a sign in, so a write is the first thing its session does.
  const writer = await ownerApi();
  const invoice = (await writer.post("/admin/invoices", { orderId, discount: "0.00" })) as { id: number; invoiceNo: string };
  const detail = (await (await api.get(`/api/v1/admin/orders/${orderId}`)).json()) as { customer: { id: number } };

  const owner = await ownerContext(browser);
  const page = await owner.newPage();
  await page.goto("/admin");
  const box = page.getByRole("searchbox", { name: "Search the dashboard" });

  // The order's reference: the order is found, and it opens that order.
  await box.fill(placed.reference);
  await box.press("Enter");
  await expect(page).toHaveURL(/\/admin\/search\?q=/);
  await expect(page.getByRole("heading", { level: 1, name: "Search" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: `Results for \u201c${placed.reference}\u201d` })).toBeVisible();
  await page.getByRole("link", { name: new RegExp(placed.reference) }).first().click();
  await expect(page).toHaveURL(new RegExp(`/admin/orders/${orderId}$`));

  // The invoice's number: the invoice is found, and it opens that invoice.
  await page.goto(`/admin/search?q=${invoice.invoiceNo}`);
  await resultsCard(page, "Invoices").getByRole("link", { name: new RegExp(invoice.invoiceNo) }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/invoices/${invoice.id}$`));

  // The customer's name (unique to this run): the customer, their order and their invoice are all found, each in its own card.
  await page.goto(`/admin/search?q=${encodeURIComponent(`Journey Customer ${tag}`)}`);
  await expect(resultsCard(page, "Orders").getByRole("link", { name: new RegExp(placed.reference) })).toBeVisible();
  await expect(resultsCard(page, "Invoices").getByRole("link", { name: new RegExp(invoice.invoiceNo) })).toBeVisible();
  await resultsCard(page, "Customers").getByRole("link", { name: new RegExp(`Journey Customer ${tag}`) }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/customers/${detail.customer.id}$`));

  // The phone number typed with spaces, as an owner would write it from a message, finds the same customer.
  const spaced = placed.phone.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3");
  await page.goto(`/admin/search?q=${encodeURIComponent(spaced)}`);
  await expect(resultsCard(page, "Customers").getByRole("link", { name: new RegExp(`Journey Customer ${tag}`) })).toBeVisible();
  await owner.close();
});

test("a search that finds nothing says so and what to try, and an empty search is a prompt", async ({ browser }) => {
  const owner = await ownerContext(browser);
  const page = await owner.newPage();
  await page.goto("/admin/search?q=zzzz-nothing-has-this-name");
  await expect(page.getByText("Nothing matches")).toBeVisible();
  await expect(page.getByText("None found")).toHaveCount(3);

  await page.goto("/admin/search");
  await expect(page.getByRole("heading", { level: 2, name: "Find an order, an invoice or a customer" })).toBeVisible();
  await owner.close();
});

test("on a phone the top bar has a magnifying glass that leads to the search page, with its own box", async ({ browser }) => {
  const owner = await browser.newContext({ storageState: OWNER_STATE, baseURL: SITE, viewport: { width: 390, height: 844 } });
  const page = await owner.newPage();
  await page.goto("/admin");
  await expect(page.getByRole("searchbox", { name: "Search the dashboard" })).toHaveCount(0);
  await page.getByRole("link", { name: "Search the dashboard" }).click();
  await expect(page).toHaveURL(/\/admin\/search$/);
  const box = page.getByRole("searchbox", { name: "Search the dashboard" });
  await expect(box).toBeVisible();
  await box.fill("Journey");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/admin\/search\?q=Journey$/);
  await owner.close();
});
