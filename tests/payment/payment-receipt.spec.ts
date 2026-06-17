import { expect, test } from "@playwright/test";

test.describe("payment receipt page", () => {
  test("renders receipt content", async ({ page }) => {
    await page.goto("/payment/receipt");

    await expect(page.getByRole("heading", { name: "رسید پرداخت" })).toBeVisible();
    await expect(page.getByText("جزئیات پرداخت")).toBeVisible();
    await expect(page.getByText("اطلاعات ارسال رسید")).toBeVisible();
    await expect(page.getByText("پرداخت امن و مطمئن")).toBeVisible();
    await expect(page.getByText("بازگشت به صفحه اصلی")).toBeVisible();
  });

  test("does not overflow horizontally on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto("/payment/receipt");

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });

    expect(hasHorizontalOverflow).toBe(false);
  });

  test("keeps hero image readable on 1024px screens", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto("/payment/receipt");

    const heroImage = page.getByAltText("تصویر کیف پول و رسید پرداخت");
    await expect(heroImage).toBeVisible();

    const box = await heroImage.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(320);
    expect(box?.width ?? 0).toBeLessThanOrEqual(380);
  });
});
