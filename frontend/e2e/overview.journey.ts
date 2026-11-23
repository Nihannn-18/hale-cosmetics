import { expect, test, type Page } from "@playwright/test";

import { ownerApi, ownerContext, placeGuestOrder, requestConsultationAsGuest, runTag } from "./support";

// The owner's Overview (decided with the developer on 2026-11-23): what needs her now, her money, and the picture of the shop. Each test
// makes the thing, reads the API's own figure for it, and checks that the page shows that figure (rule R7: the page adds nothing up) and
// that what it lists leads to the right page. The database is shared with the other journeys, so a figure is compared with the API's
// answer, or a count is compared before and after, never with a fixed number.

type Group = { count: number; items: { id: number }[] };
type Attention = { appointmentRequests: Group; ordersToConfirm: Group; notInvoiced: Group; unpaidInvoices: { count: number; amountOutstanding: string; items: { id: number }[] } };
type Sales = { thisMonth: { total: string; received: string; products: string; treatments: string } };

// "2000.00" as the dashboard writes it: "Rs. 2,000" (the cents only when they are not zero).
function price(text: string): string {
  const [whole, cents] = text.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return cents && cents !== "00" ? `Rs. ${grouped}.${cents}` : `Rs. ${grouped}`;
}

// A write made through a session of its own: the API's CSRF token changes after a write, so each write signs in again, as the other journeys do.
async function moveOrder(id: number, status: string) {
  const { patch } = await ownerApi();
  await patch(`/admin/orders/${id}/status`, { status });
}

async function attention(api: Awaited<ReturnType<typeof ownerApi>>["api"]): Promise<Attention> {
  return (await (await api.get("/api/v1/admin/overview/attention")).json()) as Attention;
}

async function sales(api: Awaited<ReturnType<typeof ownerApi>>["api"]): Promise<Sales> {
  return (await (await api.get("/api/v1/admin/overview/sales")).json()) as Sales;
}

// Opens the Overview once every part has been drawn (each streams in on its own).
async function openOverview(page: Page) {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 2, name: /Good (morning|afternoon|evening)/ })).toBeVisible();
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), undefined, { timeout: 20_000 });
}

function card(page: Page, title: string) {
  return page.getByRole("region", { name: title });
}

test("what is waiting is on the overview with its count, and each row goes to its page", async ({ browser }) => {
  const { api } = await ownerApi();
  const before = await attention(api);
  const tag = runTag();
  await placeGuestOrder(tag);
  await requestConsultationAsGuest(tag);
  const after = await attention(api);
  expect(after.ordersToConfirm.count).toBe(before.ordersToConfirm.count + 1);
  expect(after.appointmentRequests.count).toBe(before.appointmentRequests.count + 1);

  const context = await ownerContext(browser);
  const page = await context.newPage();
  await openOverview(page);

  // The greeting counts everything that waits, and the cards carry the API's own counts.
  await expect(card(page, "New orders").getByText(String(after.ordersToConfirm.count), { exact: true }).first()).toBeVisible();
  await expect(card(page, "Appointment requests").getByText(String(after.appointmentRequests.count), { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/\d+ things? need you\.|One thing needs you\./)).toBeVisible();

  // The first row of a card is the one that has waited longest, and its button goes to that order or request.
  await card(page, "New orders").getByRole("link", { name: "Open" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/admin/orders/${after.ordersToConfirm.items[0].id}$`));
  await openOverview(page);
  await card(page, "Appointment requests").getByRole("link", { name: "Review" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/admin/appointments/${after.appointmentRequests.items[0].id}$`));
  await context.close();
});

test("sales, received and still to collect are the API's own figures, and an invoice is a sale before it is paid", async ({ browser }) => {
  const tag = runTag();
  const order = await placeGuestOrder(tag);
  const { api } = await ownerApi();
  const found = (await (await api.get(`/api/v1/admin/orders?q=${order.reference}`)).json()) as { items: { id: number; total: string }[] };
  const orderId = found.items[0].id;
  await moveOrder(orderId, "CONFIRMED");

  const beforeSales = await sales(api);
  const raise = await ownerApi();
  const invoice = (await raise.post("/admin/invoices", { orderId, discount: "0.00" })) as { id: number; total: string };
  const afterInvoice = await sales(api);

  // An invoice is a sale the moment it is raised (and nothing is received yet): R4.
  expect(Number(afterInvoice.thisMonth.products) - Number(beforeSales.thisMonth.products)).toBeCloseTo(Number(invoice.total), 2);
  expect(afterInvoice.thisMonth.received).toBe(beforeSales.thisMonth.received);

  const context = await ownerContext(browser);
  const page = await context.newPage();
  await openOverview(page);
  const figures = page.locator("main");
  await expect(figures.getByText(price(afterInvoice.thisMonth.total), { exact: true }).first()).toBeVisible();
  await expect(figures.getByText(price(afterInvoice.thisMonth.products), { exact: true }).first()).toBeVisible();

  // Paying it moves money to received and takes it off what is still to collect.
  const outstandingBefore = (await attention(api)).unpaidInvoices.amountOutstanding;
  const pay = await ownerApi();
  await pay.post(`/admin/invoices/${invoice.id}/payments`, { method: "CASH", amount: invoice.total });
  const afterPayment = await sales(api);
  expect(Number(afterPayment.thisMonth.received) - Number(afterInvoice.thisMonth.received)).toBeCloseTo(Number(invoice.total), 2);
  const outstandingAfter = (await attention(api)).unpaidInvoices.amountOutstanding;
  expect(Number(outstandingBefore) - Number(outstandingAfter)).toBeCloseTo(Number(invoice.total), 2);

  await openOverview(page);
  await expect(page.getByText(price(afterPayment.thisMonth.received), { exact: true }).first()).toBeVisible();
  await expect(page.getByText(price(outstandingAfter), { exact: true }).first()).toBeVisible();
  await context.close();
});

test("work that is finished but not invoiced is listed until it is invoiced, so the sales are never quietly incomplete", async ({ browser }) => {
  const tag = runTag();
  const order = await placeGuestOrder(tag);
  const { api } = await ownerApi();
  const found = (await (await api.get(`/api/v1/admin/orders?q=${order.reference}`)).json()) as { items: { id: number }[] };
  const orderId = found.items[0].id;
  const before = await attention(api);
  for (const status of ["CONFIRMED", "DISPATCHED", "COMPLETED"]) await moveOrder(orderId, status);

  const completed = await attention(api);
  expect(completed.notInvoiced.count).toBe(before.notInvoiced.count + 1);

  const context = await ownerContext(browser);
  const page = await context.newPage();
  await openOverview(page);
  await expect(card(page, "Finished but not invoiced").getByText(String(completed.notInvoiced.count), { exact: true }).first()).toBeVisible();

  const raise = await ownerApi();
  await raise.post("/admin/invoices", { orderId, discount: "0.00" });
  expect((await attention(api)).notInvoiced.count).toBe(before.notInvoiced.count);
  await context.close();
});

test("the money is in the first screen of a laptop and of a phone, and the charts say what they show", async ({ browser }) => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({ storageState: "e2e/.auth/owner.json", baseURL: process.env.E2E_SITE_URL ?? "http://localhost:3200", viewport });
    const page = await context.newPage();
    await openOverview(page);

    // At a glance: this month's sales are on the first screen without scrolling.
    const sales = await page.getByText(/^Sales in /).boundingBox();
    expect(sales!.y + sales!.height, `the sales figure is in the first screen at ${viewport.width} px`).toBeLessThan(viewport.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `no sideways scroll at ${viewport.width} px`).toBe(true);

    // Each chart is an image with a label and has its figures as a table for a screen reader.
    await expect(page.getByRole("img", { name: /Sales by month in \d{4}, products and treatments/ })).toBeVisible();
    await expect(page.getByRole("table", { name: /Sales by month in \d{4}/ })).toHaveCount(1);
    await expect(page.getByRole("img", { name: /Orders placed and appointments held/ })).toBeVisible();
    await expect(page.getByRole("img", { name: /Raw material purchases by month/ })).toBeVisible();
    await expect(page.getByText("Purchases only, not what you used")).toBeVisible();

    // Sales are not profit, and nothing on the page says so otherwise: the only mention is the note that they are not.
    const words = (await page.locator("main").innerText()).toLowerCase();
    expect(words.replace(/they are not profit/g, "")).not.toMatch(/profit|margin|cost of goods/);
    await context.close();
  }
});
