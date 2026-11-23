import { expect, test } from "@playwright/test";

import { ownerApi, ownerContext, placeGuestOrder, requestConsultationAsGuest, runTag } from "./support";

// The quick buttons in the owner's lists (decided with the developer on 2026-11-23): the next step of an order, Record a payment on an invoice that
// is owed on, and Review request on an appointment that waits. Each pressed in the list, without opening the record, and checked against what the
// API now holds. The database is shared with the other journeys, so each test finds its own row by a reference it made.

async function orderId(reference: string): Promise<number> {
  const { api } = await ownerApi();
  const found = (await (await api.get(`/api/v1/admin/orders?q=${reference}`)).json()) as { items: { id: number }[] };
  return found.items[0].id;
}

async function orderStatus(id: number): Promise<string> {
  const { api } = await ownerApi();
  return ((await (await api.get(`/api/v1/admin/orders/${id}`)).json()) as { status: string }).status;
}

test("an order is moved forward from its row in the list, with a notice, and the row shows the new step", async ({ browser }) => {
  const placed = await placeGuestOrder(runTag());
  const id = await orderId(placed.reference);
  const owner = await ownerContext(browser);
  const page = await owner.newPage();
  await page.goto(`/admin/orders?q=${placed.reference}`);
  const row = page.getByRole("row").filter({ hasText: placed.reference });

  // A new order waits for her: its row says Placed, and the button is the card's own "Confirm order".
  await expect(row.getByText("Placed", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: `Confirm order, ${placed.reference}` }).click();
  await expect(page.getByRole("status").filter({ hasText: "Order confirmed" })).toBeVisible();

  // Still on the list (the row was not opened), the row now says Confirmed, and the next step of a delivery is Mark dispatched.
  await expect(page).toHaveURL(/\/admin\/orders\?q=/);
  await expect(row.getByText("Confirmed", { exact: true })).toBeVisible();
  await expect(row.getByRole("button", { name: `Mark dispatched, ${placed.reference}` })).toBeVisible();
  expect(await orderStatus(id)).toBe("CONFIRMED");

  // Pressing the rest of the row still opens the order.
  await row.getByRole("link", { name: placed.reference }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/orders/${id}$`));
  await owner.close();
});

test("a list that has gone stale cannot override what the API holds: a cancelled order is not confirmed from an old row", async ({ browser }) => {
  const placed = await placeGuestOrder(runTag());
  const id = await orderId(placed.reference);
  const owner = await ownerContext(browser);
  const page = await owner.newPage();
  await page.goto(`/admin/orders?q=${placed.reference}`);
  const row = page.getByRole("row").filter({ hasText: placed.reference });
  await expect(row.getByRole("button", { name: `Confirm order, ${placed.reference}` })).toBeVisible();

  // Meanwhile the order is cancelled elsewhere.
  const writer = await ownerApi();
  await writer.patch(`/admin/orders/${id}/status`, { status: "CANCELLED" });

  // The old row's button is refused by the API, the list is asked again, and the row shows the truth with no button.
  await row.getByRole("button", { name: `Confirm order, ${placed.reference}` }).click();
  await expect(row.getByText("Cancelled", { exact: true })).toBeVisible();
  await expect(row.getByRole("button")).toHaveCount(0);
  expect(await orderStatus(id)).toBe("CANCELLED");
  await owner.close();
});

test("an invoice that is owed on is paid from its row with the invoice's own dialog, and the row shows Paid", async ({ browser }) => {
  const placed = await placeGuestOrder(runTag());
  const id = await orderId(placed.reference);
  const writer = await ownerApi();
  const invoice = (await writer.post("/admin/invoices", { orderId: id, discount: "0.00" })) as { id: number; invoiceNo: string };

  const owner = await ownerContext(browser);
  const page = await owner.newPage();
  await page.goto(`/admin/invoices?q=${invoice.invoiceNo}`);
  const row = page.getByRole("row").filter({ hasText: invoice.invoiceNo });
  await expect(row.getByText("Unpaid", { exact: true })).toBeVisible();

  // The dialog starts from the balance (R4: only a payment she records changes the status), so paying in full is one choice of how.
  await row.getByRole("button", { name: `Record a payment, ${invoice.invoiceNo}` }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Amount received")).not.toHaveValue("");
  await dialog.getByLabel("How").selectOption("CASH");
  await dialog.getByRole("button", { name: "Record it" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Payment recorded" })).toBeVisible();

  await expect(row.getByText("Paid", { exact: true })).toBeVisible();
  await expect(row.getByRole("button")).toHaveCount(0);
  await expect(page).toHaveURL(/\/admin\/invoices\?q=/);
  await owner.close();
});

test("a request that waits has a Review request button on its row, and it opens the request", async ({ browser }) => {
  const request = await requestConsultationAsGuest(runTag());
  const owner = await ownerContext(browser);
  const page = await owner.newPage();
  await page.goto("/admin/appointments?status=REQUESTED");
  const row = page.getByRole("row").filter({ hasText: request.reference });

  await expect(row.getByText("Requested", { exact: true })).toBeVisible();
  await row.getByRole("link", { name: `Review request, ${request.reference}` }).click();
  await expect(page).toHaveURL(/\/admin\/appointments\/\d+$/);
  await expect(page.getByText(request.reference).first()).toBeVisible();
  await owner.close();
});

test("a product is marked out of stock and back in stock from its row, and an out-of-stock product on the shop waits for her", async ({ browser }) => {
  const { api } = await ownerApi();
  const body = (await (await api.get("/api/v1/admin/products")).json()) as { id: number; name: string; active: boolean; inStock: boolean }[] | { items: { id: number; name: string; active: boolean; inStock: boolean }[] };
  const all = Array.isArray(body) ? body : body.items;
  // A product the other journeys do not order or open, put back as it was whatever happens.
  const product = all.filter((item) => item.active && item.inStock && !/Arbutin|Vitamin C/.test(item.name)).at(-1);
  test.skip(!product, "the demo catalogue has no spare product to switch");
  const owner = await ownerContext(browser);
  try {
    const page = await owner.newPage();
    await page.goto("/admin/products");
    const row = page.getByRole("row").filter({ hasText: product!.name });

    await row.getByRole("button", { name: `Mark out of stock, ${product!.name}` }).click();
    await expect(page.getByRole("status").filter({ hasText: "Marked out of stock" })).toBeVisible();

    // The row says Out of stock, now offers the ink "Back in stock" and, being on the shop, is the kind that waits for her.
    await expect(row.getByText("Out of stock", { exact: true })).toBeVisible();
    await expect(row.getByRole("button", { name: `Back in stock, ${product!.name}` })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/products$/);

    await row.getByRole("button", { name: `Back in stock, ${product!.name}` }).click();
    await expect(page.getByRole("status").filter({ hasText: "Back in stock" })).toBeVisible();
    await expect(row.getByRole("button", { name: `Mark out of stock, ${product!.name}` })).toBeVisible();
  } finally {
    await owner.close();
    const writer = await ownerApi();
    await writer.patch(`/admin/products/${product!.id}`, { inStock: true });
  }
});

test("a material that is running low is bought from its row, in the purchase dialog already on that material", async ({ browser }) => {
  const name = `Journey material ${runTag()}`;
  const writer = await ownerApi();
  await writer.post("/admin/materials", { name, unit: "g", supplierId: null, lowStockThreshold: "5", active: true });

  const owner = await ownerContext(browser);
  const page = await owner.newPage();
  await page.goto("/admin/materials");
  const row = page.getByRole("row").filter({ hasText: name });
  await expect(row.getByText("Low", { exact: true })).toBeVisible();

  await row.getByRole("button", { name: `Record a purchase of ${name}` }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Material").locator("option:checked")).toHaveText(new RegExp(name));
  await dialog.getByLabel("Quantity").fill("10");
  await dialog.getByLabel("Total cost (Rs.)").fill("1000");
  await dialog.getByLabel("Supplier").selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Record it" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Purchase recorded" })).toBeVisible();

  // Ten against a minimum of five: no longer low, so the row has no button and says Fine.
  await expect(row.getByText("Fine", { exact: true })).toBeVisible();
  await expect(row.getByRole("button", { name: `Record a purchase of ${name}` })).toHaveCount(0);
  await owner.close();
});
