import { expect, test } from "@playwright/test";

import { ownerContext, placeGuestOrder, runTag } from "./support";

// Journey 4: order to invoice to payment. The owner makes the branded invoice for an order, with a discount; it starts
// Unpaid (rule R4: an invoice is not a payment). Only payments the owner records change that: a part payment makes it
// Partially paid with the balance left, the rest makes it Paid. The PDF opens as a real PDF. Every figure is the server's
// (rule R7): the order's lines and delivery fee, less the discount.
test("the owner invoices an order, records a part payment and then the rest", async ({ browser }) => {
  const tag = runTag();
  const order = await placeGuestOrder(tag);

  const owner = await ownerContext(browser);
  const page = await owner.newPage();

  // Open the order and create its invoice with a discount of Rs. 250.
  await page.goto("/admin/orders");
  await page.getByRole("link", { name: order.reference }).click();
  await page.getByRole("button", { name: "Create an invoice" }).click();
  const create = page.getByRole("dialog");
  // What the invoice will be: what it is for and that it starts Unpaid (an invoice is not a payment, R4).
  await expect(create.getByText(order.reference)).toBeVisible();
  await expect(create.getByText("Starting status")).toBeVisible();
  await create.getByLabel("Discount (Rs.)").fill("250");
  await create.getByRole("button", { name: "Create it" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Invoice created" })).toBeVisible();
  await page.getByRole("link", { name: /^View invoice HC-\d+/ }).click();

  // The invoice: Rs. 2,000 for the serum and Rs. 450 delivery, less the discount: Rs. 2,200, and nothing paid yet.
  await expect(page.getByText("Unpaid").first()).toBeVisible();
  await expect(page.getByText("Rs. 2,200").first()).toBeVisible();

  // The PDF is a real PDF, served only to the owner.
  const pdfLink = page.getByRole("link", { name: "View PDF" });
  const pdf = await owner.request.get((await pdfLink.getAttribute("href")) as string);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString("latin1")).toBe("%PDF-");

  // A part payment of Rs. 1,000 in cash: Partially paid, Rs. 1,200 still to pay.
  await page.getByRole("button", { name: "Record payment" }).click();
  const payment = page.getByRole("dialog");
  await payment.getByLabel("Amount (Rs.)").fill("1000");
  await payment.getByLabel("Method").selectOption("CASH");
  await payment.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByText("Partially paid").first()).toBeVisible();
  await expect(page.getByText("Rs. 1,200").first()).toBeVisible();

  // The rest (the amount is filled in with the balance): Paid.
  await page.getByRole("button", { name: "Record payment" }).click();
  const rest = page.getByRole("dialog");
  await expect(rest.getByLabel("Amount (Rs.)")).toHaveValue("1200");
  await rest.getByLabel("Method").selectOption("BANK_TRANSFER");
  await rest.getByLabel("Reference (optional)").fill(`TXN-${tag}`);
  await rest.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByText("Paid", { exact: true }).first()).toBeVisible();

  // Nothing is left to pay, so there is nothing more to record.
  await expect(page.getByRole("button", { name: "Record payment" })).toHaveCount(0);

  await owner.close();
});
