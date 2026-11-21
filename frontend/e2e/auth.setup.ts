import { expect, test as setup } from "@playwright/test";

import { OWNER_STATE, signInAsOwner } from "./support";

// Signs the owner in once, through the real sign in page, and saves the login so the journeys that need the dashboard start
// signed in instead of repeating this.
setup("the owner can sign in", async ({ page }) => {
  await signInAsOwner(page);
  await expect(page.getByRole("heading", { name: "Needs your attention" })).toBeVisible();
  await page.context().storageState({ path: OWNER_STATE });
});
