import { expect, test } from "@playwright/test";

test("an unknown or unauthorized failed receipt is never exposed", async ({ page }) => {
  await page.goto("/payment/failed?order=RVJ-NOT-OWNED");
  await expect(page).toHaveURL(/\/products$/);
});

