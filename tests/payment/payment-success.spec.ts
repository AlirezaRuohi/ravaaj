import { expect, test } from "@playwright/test";

test("an unknown or unauthorized success receipt is never exposed", async ({ page }) => {
  await page.goto("/payment/success?order=RVJ-NOT-OWNED");
  await expect(page).toHaveURL(/\/products$/);
});

test("success receipt route remains responsive while redirecting private data", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/payment/success?order=RVJ-NOT-OWNED");
  await expect(page).toHaveURL(/\/products$/);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  expect(overflow).toBe(false);
});

