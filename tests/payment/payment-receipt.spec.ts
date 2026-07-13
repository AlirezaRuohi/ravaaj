import { expect, test } from "@playwright/test";

test("an unknown or unauthorized receipt redirects to the private dashboard", async ({ page }) => {
  await page.goto("/payment/receipt?order=RVJ-NOT-OWNED");
  await expect(page).toHaveURL(/\/me\?view=payments/);
});

