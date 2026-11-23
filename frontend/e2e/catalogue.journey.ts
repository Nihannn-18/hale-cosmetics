import { expect, test } from "@playwright/test";

import { ownerContext, pngFile, runTag } from "./support";

// The owner's catalogue (A5, A6): a product with a photograph, whose description the form insists on and whose shape it checks, then a change
// of stock; and a service, which she withdraws from the site. Every word is the board's (Admin-v2-Catalogue).
test("the owner adds a product with a photograph, changes its stock, and adds and withdraws a service", async ({ browser }) => {
  const tag = runTag();
  const owner = await ownerContext(browser);
  const page = await owner.newPage();

  // Add a product: no photograph yet, so the form says so and shows the drop box.
  await page.goto("/admin/products");
  await page.getByRole("link", { name: "Add a product" }).click();
  await expect(page.getByRole("heading", { name: "A new product", level: 2 })).toBeVisible();
  await expect(page.getByText("Drop a photograph here, or choose a file")).toBeVisible();

  const name = `Journey Serum ${tag}`;
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Category").selectOption({ index: 1 });
  await page.getByLabel("Size").fill("15 ml");
  await page.getByLabel("Price (Rs.)").fill("2400");
  await page.getByLabel("Packaging").selectOption("DROPPER");
  await page.getByLabel("Benefit line").fill("A light serum with vitamin C.");

  // A landscape photograph: it is used, but the form says it is not 3:4 and what the shop will do about it.
  await page.getByLabel("Photograph file").setInputFiles(pngFile(40, 30));
  await expect(page.getByText("This photograph is 4:3, not 3:4.")).toBeVisible();
  await expect(page.getByText("Not 3:4", { exact: true })).toBeVisible();
  await expect(page.getByText("3:4 — the shop frame")).toBeVisible();

  // A portrait one replaces it: no advisory now.
  await page.getByLabel("Photograph file").setInputFiles(pngFile(30, 40));
  await expect(page.getByText("Yours, 3:4")).toBeVisible();
  await expect(page.getByText("This photograph is 4:3, not 3:4.")).toHaveCount(0);

  // The description is required: the form says so before it sends anything.
  await page.getByRole("button", { name: "Add the product" }).click();
  await expect(page.getByText("Write a photo description before you save. The shop cannot publish a picture without one.")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/products\/new$/);

  await page.getByLabel("Photo description").fill("A flat grey test picture, standing in for an amber dropper bottle.");
  await page.getByRole("button", { name: "Add the product" }).click();
  await expect(page).toHaveURL(/\/admin\/products\?saved=added$/);
  await expect(page.getByRole("status").filter({ hasText: "Product added" })).toBeVisible();

  // The list has it, with the owner's photograph, in stock and on the shop.
  const row = page.getByRole("row").filter({ hasText: name });
  await expect(row.getByText("Yours", { exact: true })).toBeVisible();
  await expect(row.getByText("In stock", { exact: true })).toBeVisible();
  await expect(row.getByText("Shown", { exact: true })).toBeVisible();
  await expect(row.getByText("Rs. 2,400")).toBeVisible();

  // Open it, switch In stock off and save: the list's Out of stock view holds it.
  await row.getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByText("3:4 — the shop frame")).toBeVisible();
  // The saved photograph is served and shows in the shop's crops (the picture is 30 px wide), and its description is read-only until replaced.
  await expect(page.locator('img[src*="/media/products/"]').first()).toHaveJSProperty("naturalWidth", 30);
  await expect(page.getByText("Picture could not load")).toHaveCount(0);
  await expect(page.getByLabel("Photo description")).toHaveAttribute("readonly", "");
  await page.getByRole("switch", { name: "In stock" }).click();
  await expect(page.getByRole("switch", { name: "In stock" })).toHaveAttribute("aria-checked", "false");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(/\/admin\/products\?saved=saved$/);
  await expect(page.getByRole("status").filter({ hasText: "Product saved" })).toBeVisible();

  await page.getByRole("link", { name: /^Out of stock/ }).click();
  await expect(page).toHaveURL(/\/admin\/products\?show=out$/);
  const outRow = page.getByRole("row").filter({ hasText: name });
  await expect(outRow.getByText("Out of stock", { exact: true })).toBeVisible();

  // Add a service: a treatment, so a consultation comes first (R1), and the form says what the page will do.
  await page.goto("/admin/services");
  await page.getByRole("link", { name: "Add a service" }).click();
  await expect(page.getByRole("heading", { name: "A new service", level: 2 })).toBeVisible();
  const service = `Journey Facial ${tag}`;
  await page.getByLabel("Name").fill(service);
  await page.getByLabel("Duration (minutes)").fill("45");
  await page.getByLabel("Price (Rs.)").fill("7500");
  await page.getByLabel("What this treatment is").fill("A calm facial. Nothing more is promised.");
  await expect(page.getByText("The treatment page shows the gate box.")).toBeVisible();
  await page.getByLabel("Kind").selectOption("CONSULTATION");
  await expect(page.getByText("Anyone can request this one straight away.")).toBeVisible();
  await page.getByLabel("Kind").selectOption("TREATMENT");
  await page.getByRole("button", { name: "Add the service" }).click();
  await expect(page).toHaveURL(/\/admin\/services\?saved=added$/);
  await expect(page.getByRole("status").filter({ hasText: "Service added" })).toBeVisible();

  const serviceRow = page.getByRole("row").filter({ hasText: service });
  await expect(serviceRow.getByText("Required", { exact: true })).toBeVisible();
  await expect(serviceRow.getByText("Offered", { exact: true })).toBeVisible();
  await expect(serviceRow.getByText("45 min")).toBeVisible();

  // Its treatment page is on the site while it is offered, and gone (the withdrawn state) once she takes it off.
  await serviceRow.getByRole("link", { name: service }).click();
  await expect(page).toHaveURL(/\/admin\/services\/\d+$/);
  const id = /\/admin\/services\/(\d+)$/.exec(page.url())?.[1];
  expect(id).toBeTruthy();
  expect((await page.request.get(`/treatments/${id}`)).status()).toBe(200);

  await page.getByRole("switch", { name: "Offer this treatment" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(/\/admin\/services\?saved=saved$/);
  await expect(page.getByRole("row").filter({ hasText: service }).getByText("Withdrawn", { exact: true })).toBeVisible();
  expect((await page.request.get(`/treatments/${id}`)).status()).toBe(404);

  await owner.close();
});
