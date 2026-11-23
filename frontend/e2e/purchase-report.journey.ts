import { expect, test, type Page } from "@playwright/test";

import { ownerContext, runTag } from "./support";

// Journey 3: purchase to report (Admin-v2-Materials). The owner adds a supplier and a raw material, records two purchases (one last month, one
// today), corrects the stock with an adjustment, and sees stock follow what was bought (the stock is the sum of its movements), both purchases in
// the purchase list and the monthly report: what was bought, labelled as purchase spending (rule R5: a purchase is not consumption), with no profit
// figure anywhere (rule R6).
function lastMonthsFirstDay(): string {
  const now = new Date();
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return first.toISOString().slice(0, 10);
}

async function recordPurchase(page: Page, material: string, supplier: string, quantity: string, cost: string, date?: string) {
  await page.goto("/admin/materials?tab=purchases&month=all");
  await page.getByRole("button", { name: "Record a purchase" }).click();
  const dialog = page.getByRole("dialog");
  const option = dialog.getByLabel("Material").locator("option", { hasText: material });
  await dialog.getByLabel("Material").selectOption((await option.getAttribute("value")) as string);
  await dialog.getByLabel("Quantity").fill(quantity);
  await dialog.getByLabel("Total cost (Rs.)").fill(cost);
  if (date) await dialog.getByLabel("Date").fill(date);
  const supplierOption = dialog.getByLabel("Supplier").locator("option", { hasText: supplier });
  await dialog.getByLabel("Supplier").selectOption((await supplierOption.getAttribute("value")) as string);
  await dialog.getByRole("button", { name: "Record it" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("status").filter({ hasText: "Purchase recorded" })).toBeVisible();
}

test("the owner records purchases and finds them in the purchase list and the monthly report", async ({ browser }) => {
  const tag = runTag();
  const supplier = `Journey Supplier ${tag}`;
  const material = `Journey Shea Butter ${tag}`;

  const owner = await ownerContext(browser);
  const page = await owner.newPage();

  // A supplier.
  await page.goto("/admin/materials?tab=suppliers");
  await page.getByRole("button", { name: "Add a supplier" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill(supplier);
  await page.getByRole("dialog").getByRole("button", { name: "Add them" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Supplier added" })).toBeVisible();
  await expect(page.getByText(supplier)).toBeVisible();

  // A raw material with 100 g in hand and a level of 50 g to be told at.
  await page.goto("/admin/materials");
  await page.getByRole("button", { name: "Add a material" }).click();
  const added = page.getByRole("dialog");
  await added.getByLabel("Name").fill(material);
  await added.getByLabel("Unit").selectOption("g");
  await added.getByLabel("Tell me when it falls to").fill("50");
  await added.getByLabel("In stock now").fill("100");
  await added.getByRole("button", { name: "Add it" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Material added" })).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: material });
  await expect(row).toContainText("100 g");
  await expect(row.getByText("Fine", { exact: true })).toBeVisible();

  // Two purchases: 100 g for Rs. 4,000 dated the first of last month, and 250 g for Rs. 5,000 today.
  await recordPurchase(page, material, supplier, "100", "4000", lastMonthsFirstDay());
  await recordPurchase(page, material, supplier, "250", "5000");

  // Both are in the purchase list, with the quantity in the material's unit and the total.
  const purchaseRows = page.getByRole("row").filter({ hasText: material });
  await expect(purchaseRows).toHaveCount(2);
  await expect(purchaseRows.filter({ hasText: "Rs. 4,000" })).toContainText("100 g");
  await expect(purchaseRows.filter({ hasText: "Rs. 5,000" })).toContainText("250 g");

  // Stock rose by what was bought: 100 + 100 + 250.
  await page.goto("/admin/materials");
  await expect(row).toContainText("450 g");

  // An adjustment from the row: the old figure is kept, and what changed is recorded with its reason.
  await page.getByRole("button", { name: `Adjust stock for ${material}` }).click();
  const adjust = page.getByRole("dialog");
  await expect(adjust.getByLabel("Material")).toHaveValue(/\d+/);
  await adjust.getByLabel("Change").fill("-50");
  await adjust.getByLabel("Reason").fill("Counted and corrected");
  await adjust.getByRole("button", { name: "Save the adjustment" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Adjustment saved" })).toBeVisible();
  await expect(row).toContainText("400 g");

  // The movements say what happened: a purchase recorded and a correction with its reason.
  await page.goto("/admin/materials?tab=movements");
  await expect(page.getByRole("row").filter({ hasText: "Counted and corrected" }).first()).toContainText("− 50 g");
  await expect(page.getByRole("row").filter({ hasText: material }).filter({ hasText: "Purchase recorded" }).first()).toContainText("+ 250 g");

  // The monthly report has both purchases by material, as purchase spending, and says nothing of profit or cost of goods.
  await page.goto("/admin/materials?tab=reports");
  await expect(page.getByRole("heading", { name: "Raw material purchase expenditure" })).toBeVisible();
  await expect(page.getByText("Purchases only — not what you used.")).toBeVisible();
  const line = page.getByRole("row").filter({ hasText: material });
  await expect(line).toContainText("Rs. 4,000");
  await expect(line).toContainText("Rs. 5,000");
  await expect(page.getByText("Total spend")).toBeVisible();
  expect((await page.locator("main").innerText()).toLowerCase()).not.toContain("profit");

  // The year chart opens from the card: this year's months, this month's bar and the sentence that nothing is estimated.
  await page.getByRole("button", { name: "Open the monthly report" }).click();
  const chart = page.getByRole("dialog");
  await expect(chart.getByRole("heading", { name: "Raw material purchase expenditure" })).toBeVisible();
  await expect(chart.getByText("Every figure here comes from the purchases you recorded; nothing is estimated.")).toBeVisible();
  await expect(chart.getByRole("button", { name: String(new Date().getFullYear() - 1) })).toBeVisible();
  await chart.getByRole("button", { name: "Close" }).last().click();
  await expect(chart).toBeHidden();

  // An address made before the board's tabs still lands on the tab that took its place.
  await page.goto("/admin/materials?tab=report");
  await expect(page.getByRole("heading", { name: "Raw material purchase expenditure" })).toBeVisible();

  await owner.close();
});
