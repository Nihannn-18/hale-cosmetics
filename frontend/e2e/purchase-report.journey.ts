import { expect, test, type Page } from "@playwright/test";

import { ownerContext, runTag } from "./support";

// Journey 3: purchase to report. The owner adds a supplier and a raw material, records two purchases (one last month, one
// today), and sees stock rise by what was bought (the stock is the sum of its movements) and both purchases in the monthly
// report: what was bought, labelled as purchase spending (rule R5: a purchase is not consumption), with no profit figure
// anywhere (rule R6).
function lastMonthsFirstDay(): string {
  const now = new Date();
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return first.toISOString().slice(0, 10);
}

async function recordPurchase(page: Page, material: string, supplier: string, quantity: string, cost: string, date?: string) {
  await page.getByRole("button", { name: "Record purchase" }).click();
  const dialog = page.getByRole("dialog");
  const option = dialog.getByLabel("Material").locator("option", { hasText: material });
  await dialog.getByLabel("Material").selectOption((await option.getAttribute("value")) as string);
  await dialog.getByLabel("Quantity").fill(quantity);
  await dialog.getByLabel("Total cost (Rs.)").fill(cost);
  if (date) await dialog.getByLabel("Date").fill(date);
  const supplierOption = dialog.getByLabel("Supplier").locator("option", { hasText: supplier });
  await dialog.getByLabel("Supplier").selectOption((await supplierOption.getAttribute("value")) as string);
  await dialog.getByRole("button", { name: "Record purchase" }).click();
  await expect(dialog).toBeHidden();
}

test("the owner records purchases and finds them in the monthly report", async ({ browser }) => {
  const tag = runTag();
  const supplier = `Journey Supplier ${tag}`;
  const material = `Journey Shea Butter ${tag}`;

  const owner = await ownerContext(browser);
  const page = await owner.newPage();

  // A supplier.
  await page.goto("/admin/materials?tab=suppliers");
  await page.getByRole("button", { name: "New supplier" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill(supplier);
  await page.getByRole("dialog").getByRole("button", { name: "Add supplier" }).click();
  await expect(page.getByText(supplier)).toBeVisible();

  // A raw material with 100 g in hand and a minimum of 50 g.
  await page.goto("/admin/materials");
  await page.getByRole("button", { name: "New material" }).click();
  const added = page.getByRole("dialog");
  await added.getByLabel("Name").fill(material);
  await added.getByLabel("Unit").selectOption("g");
  await added.getByLabel("Minimum").fill("50");
  await added.getByLabel("Opening stock").fill("100");
  await added.getByRole("button", { name: "Add material" }).click();
  const row = page.getByText(material).locator("xpath=ancestor::div[contains(@class,'grid-cols')][1]");
  await expect(row).toContainText("100 g");

  // Two purchases: 100 g for Rs. 4,000 dated the first of last month, and 250 g for Rs. 5,000 today.
  await recordPurchase(page, material, supplier, "100", "4000", lastMonthsFirstDay());
  await recordPurchase(page, material, supplier, "250", "5000");

  // Stock rose by what was bought: 100 + 100 + 250.
  await expect(row).toContainText("450 g");

  // The monthly report has both, as purchase spending, and says nothing of profit or cost of goods.
  await page.goto("/admin/materials?tab=report");
  await expect(page.getByRole("heading", { name: "Raw material purchase expenditure" })).toBeVisible();
  const line = page.getByText(material).locator("xpath=ancestor::div[contains(@class,'grid-cols')][1]");
  await expect(line).toContainText("Rs. 4,000");
  await expect(line).toContainText("Rs. 5,000");
  await expect(page.getByText("Total spend")).toBeVisible();
  // The page says plainly that it holds no profit or cost-of-goods figure; with that sentence set aside, "profit" appears nowhere.
  await expect(page.getByText("no profit or cost-of-goods figures are shown anywhere", { exact: false })).toBeVisible();
  const body = (await page.locator("main").innerText()).toLowerCase().replace("no profit or cost-of-goods figures are shown anywhere.", "");
  expect(body).not.toContain("profit");

  await owner.close();
});
