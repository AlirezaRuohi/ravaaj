import { expect, test } from "@playwright/test";

test("an unknown or unauthorized receipt stays behind authentication", async ({ page }) => {
  await page.goto("/payment/receipt?order=RVJ-NOT-OWNED");
  await expect(page).toHaveURL(/\/auth\?next=%2Fme%3Fview%3Dpayments$/);
});
