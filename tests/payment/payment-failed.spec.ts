import { expect, test } from "@playwright/test";

test.describe("payment failed page", () => {
  test("renders failed payment content", async ({ page }) => {
    await page.goto("/payment/failed");

    await expect(page.getByRole("heading", { name: /پرداخت ناموفق/ })).toBeVisible();
    await expect(page.getByText("پرداخت انجام نشد!")).toBeVisible();
    await expect(page.getByText("خطای پرداخت")).toBeVisible();
    await expect(page.getByText("تلاش مجدد")).toBeVisible();
    await expect(page.getByText("بازگشت و انتخاب روش دیگر")).toBeVisible();
  });

  test("supports responsive mobile layout", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto("/payment/failed");

    await expect(page.getByRole("heading", { name: /پرداخت ناموفق/ })).toBeVisible();
    await expect(page.locator("main")).not.toHaveJSProperty("scrollWidth", 99999);

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });

    expect(hasHorizontalOverflow).toBe(false);
  });

  test("keeps hero readable on 1024px screens", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto("/payment/failed");

    const heroImage = page.getByAltText("تصویر پرداخت ناموفق");
    await expect(heroImage).toBeVisible();

    const box = await heroImage.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(300);
    expect(box?.width ?? 0).toBeLessThanOrEqual(360);
  });
});
