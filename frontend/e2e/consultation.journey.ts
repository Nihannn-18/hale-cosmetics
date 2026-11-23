import { expect, test, type Page } from "@playwright/test";

import { guestContext, ownerContext, phoneFor, requestConsultationAsGuest, runTag, uniqueDay } from "./support";

// Journey 2: consultation to treatment. A guest asks for a consultation (a request is not a booking, rule R2) and then opens
// an account with the same email and phone, which links the account to that request. The treatment is locked until the owner
// has confirmed, completed and recorded a Suitable outcome (rule R1): then it unlocks, the customer requests it, and the owner
// confirms it. The owner cannot confirm a second appointment on top of it (rule R3): an overlapping time is refused, an
// adjacent one is accepted.

// Picks a day a week ahead (today's slots may all have passed, whatever time the test runs) and the first time the page offers
// that day, then sends the request.
async function chooseTimeAndSend(page: Page) {
  await page.locator('[aria-labelledby="request-date-label"] button:not([disabled])').nth(7).click();
  await page.locator('[aria-labelledby="request-slot-label"] button:not([disabled])').first().click();
  await page.getByRole("button", { name: "Send the request" }).click();
}

// Confirms the appointment open in the dashboard for a date and a time.
async function confirmAt(page: Page, date: string, time: string) {
  await page.getByRole("button", { name: "Confirm this appointment" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Day").fill(date);
  await dialog.getByLabel("Time").fill(time);
  await dialog.getByRole("button", { name: "Confirm it" }).click();
  return dialog;
}

test("a Suitable consultation unlocks a treatment, and the owner cannot double book", async ({ browser }) => {
  const tag = runTag();
  const phone = phoneFor(tag);
  const email = `customer-${tag}@example.test`;
  const day = uniqueDay(tag);

  // A guest asks for a consultation.
  const customer = await guestContext(browser);
  const page = await customer.newPage();
  await page.goto("/consultation");
  await page.getByLabel("Full name").fill(`Journey Customer ${tag}`);
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("What would you like help with?").fill("Uneven skin tone");
  await chooseTimeAndSend(page);
  await expect(page).toHaveURL(/\/consultation\/sent/);
  const consultation = (await page.getByText(/BKG-\d{6}/).first().innerText()).match(/BKG-\d{6}/)?.[0] as string;
  expect(consultation).toBeTruthy();

  // They open an account with the same email and phone, and find the treatment locked: booking a consultation unlocks nothing.
  await page.goto("/account/register");
  await page.getByLabel("Full name").fill(`Journey Customer ${tag}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Password", { exact: true }).fill("journey-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/account$/);

  // The account page: no orders yet, and the Bookings tab holds the consultation, still Requested, with the page saying a request is not a booking.
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  await expect(page.getByText("Signed in as")).toContainText(email.toLowerCase());
  await expect(page.getByText("No orders yet")).toBeVisible();
  await page.getByRole("link", { name: "Bookings" }).click();
  await expect(page).toHaveURL(/\/account\?tab=bookings$/);
  await expect(page.getByText(consultation)).toBeVisible();
  await expect(page.getByText("Requested", { exact: true })).toBeVisible();
  await expect(page.getByText("A request is not a booking.")).toBeVisible();

  // Signing out and back in works through the log in form, and the eye shows what is typed.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/shop$/);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/account\/login\?next=%2Faccount$/);
  await page.getByLabel("Email").fill(email);
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("journey-password-123");
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show the password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account$/);

  await page.goto("/treatments");
  await page.getByRole("link", { name: "See this treatment: Hydra Facial" }).click();
  await expect(page.getByText("A consultation comes first")).toBeVisible();
  await expect(page.getByRole("link", { name: "Request this treatment" })).toHaveCount(0);

  // The owner opens the request. It is only Requested until the owner confirms it.
  const owner = await ownerContext(browser);
  const dash = await owner.newPage();
  await dash.goto("/admin/appointments");
  await dash.getByRole("link", { name: consultation, exact: true }).click();
  await expect(dash.getByText("Requested").first()).toBeVisible();

  // Confirm, complete, and record the outcome: Suitable.
  const confirmed = await confirmAt(dash, day, "10:00");
  await expect(dash.getByRole("status").filter({ hasText: "Appointment confirmed" })).toBeVisible();
  await expect(confirmed).toBeHidden();
  await dash.getByRole("button", { name: "Mark as completed" }).click();
  await dash.getByRole("dialog").getByRole("button", { name: "Mark it completed" }).click();
  await expect(dash.getByRole("status").filter({ hasText: "Appointment marked completed" })).toBeVisible();
  await dash.getByRole("radio", { name: /Suitable/ }).first().click();
  await dash.getByRole("button", { name: "Save the outcome" }).click();
  await expect(dash.getByRole("status").filter({ hasText: "Outcome saved" })).toBeVisible();

  // The treatment is now open to the customer, who requests it.
  await page.reload();
  await expect(page.getByText("Your consultation is done")).toBeVisible();
  await page.getByRole("link", { name: "Request this treatment" }).click();
  await chooseTimeAndSend(page);
  await expect(page).toHaveURL(/\/consultation\/sent/);
  const treatment = (await page.getByText(/BKG-\d{6}/).first().innerText()).match(/BKG-\d{6}/)?.[0] as string;
  expect(treatment).not.toBe(consultation);

  // The owner confirms the treatment for 11:00 (an hour long).
  await dash.goto("/admin/appointments");
  await dash.getByRole("link", { name: treatment, exact: true }).click();
  await confirmAt(dash, day, "11:00");
  await expect(dash.getByRole("status").filter({ hasText: "Appointment confirmed" })).toBeVisible();

  // The calendar draws the treatment at its minute (11:00, an hour long), 48 px an hour from 9.00. The consultation was completed, so it has left
  // the calendar: only confirmed appointments are on it.
  await dash.goto(`/admin/calendar?view=day&date=${day}`);
  const column = dash.locator(`[data-day="${day}"]`);
  await expect(column.getByRole("link", { name: /Hydra Facial/ })).toHaveCSS("top", "96px");
  await expect(column.getByRole("link", { name: /Hydra Facial/ })).toHaveCSS("height", "48px");
  await expect(column.getByRole("link", { name: /Consultation/ })).toHaveCount(0);
  await dash.goto("/admin/appointments");

  // A second request cannot be confirmed on top of it: 11:30 overlaps the treatment, and the appointment stays Requested.
  const second = await requestConsultationAsGuest(tag);
  await dash.goto("/admin/appointments");
  await dash.getByRole("link", { name: second.reference, exact: true }).click();
  const dialog = await confirmAt(dash, day, "11:30");
  await expect(dialog.getByText("That time is already taken.")).toBeVisible();
  await expect(dialog.getByText(/is already booked/)).toBeVisible();
  await expect(dialog.getByLabel("Time")).toHaveAttribute("aria-invalid", "true");

  // 12:00 starts exactly when the treatment ends, so it is accepted.
  await dialog.getByLabel("Time").fill("12:00");
  await dialog.getByRole("button", { name: "Confirm it" }).click();
  await expect(dash.getByRole("status").filter({ hasText: "Appointment confirmed" })).toBeVisible();

  await customer.close();
  await owner.close();
});
