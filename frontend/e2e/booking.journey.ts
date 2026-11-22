import { expect, test } from "@playwright/test";

import { SITE } from "./support";

// The treatments and the consultation request in the v2 look (Public-v2-Booking): the list counts what the API sent and opens each service, a
// guest sees the "log in" state of the gate with the request button held (rule R1), a treatment that is not there is a 404 that says it is not
// being offered, and the consultation form points out what is missing and what is too long, next to the field. Drawn with reduced motion asked for.
test("a guest reads the treatments, meets the gate, and is shown what the consultation request is missing", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: SITE, viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const page = await context.newPage();

  await page.goto("/treatments");
  await expect(page.getByRole("heading", { level: 1, name: "Treatments" })).toBeVisible();
  const cards = await page.locator("article").count();
  expect(cards).toBeGreaterThan(1);
  // The loading page says the same words while the list streams in, so the last of them is the real one.
  await expect(page.getByText(/, by appointment\. Every one of them starts the same way/).last()).toBeVisible();
  await expect(page.getByText("Open to you")).toHaveCount(1);
  await expect(page.getByText("Consultation first")).toHaveCount(cards - 1);

  // A treatment: the gate says to log in, the request button is held, and there is no link to the request page.
  await page.getByRole("link", { name: "See this treatment: Hydra Facial" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Hydra Facial" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Log in to see where you stand" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Request this treatment" })).toBeDisabled();
  await expect(page.getByRole("link", { name: "Request this treatment" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", /\/account\/register\?next=%2Ftreatments%2F\d+/);

  // A request page for a treatment sends a guest to log in.
  await page.goto(`${new URL(page.url()).pathname}/request`);
  await expect(page).toHaveURL(/\/account\/login\?next=/);

  // A treatment that is not there says it is not being offered, with a 404.
  const missing = await page.goto("/treatments/999999");
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This treatment is not being offered" })).toBeVisible();

  // The consultation request: nothing chosen is pointed out next to the fields; a note over 1000 characters keeps its words and says by how much.
  await page.goto("/consultation");
  await expect(page.getByRole("heading", { level: 1, name: "Request a consultation" })).toBeVisible();
  await page.getByRole("button", { name: "Send the request" }).click();
  await expect(page.getByText("Enter your name.")).toBeVisible();
  await expect(page.getByText("Nothing is chosen yet.")).toBeVisible();
  await page.getByLabel("What would you like help with?").fill("x".repeat(1060));
  await expect(page.getByText("1,060 / 1,000")).toBeVisible();
  await expect(page.getByText("That is 1,060 characters. Take out 60 and it will send.")).toBeVisible();
  expect(await page.getByLabel("What would you like help with?").inputValue()).toHaveLength(1060);

  await context.close();
});
