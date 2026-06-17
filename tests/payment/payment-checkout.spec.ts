import { expect, test } from "@playwright/test";

test.describe("minimal checkout payment page", () => {
  test("renders mosaic order, discount, breakdown and actions", async ({ page }) => {
    await page.goto("/payment");

    await expect(page.getByRole("heading", { name: "پرداخت سفارش" })).toBeVisible();
    await expect(page.getByText("مبلغ قابل پرداخت")).toBeVisible();
    await expect(page.getByRole("heading", { name: "سفارش" })).toBeVisible();
    await expect(page.getByText("اشتراک ویژه ۳۰ روزه")).toBeVisible();
    await expect(page.getByRole("heading", { name: "کد تخفیف" })).toBeVisible();
    await expect(page.getByRole("button", { name: "اعمال کد" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "جزئیات مبلغ" })).toBeVisible();
    await expect(page.getByText("مالیات")).toBeVisible();
    await expect(page.getByText("پرداخت و انتقال به درگاه")).toBeVisible();
  });

  test("manual clearing discount immediately removes applied discount", async ({ page }) => {
    await page.goto("/payment");

    await expect(page.getByText("۲۰٪ تخفیف")).toBeVisible();
    await page.getByLabel("کد تخفیف").fill("");
    await expect(page.getByText("۲۰٪ تخفیف")).not.toBeVisible();
  });

  test("red clear button removes the discount code", async ({ page }) => {
    await page.goto("/payment");

    await page.getByRole("button", { name: "حذف کد تخفیف" }).click();
    await expect(page.getByLabel("کد تخفیف")).toHaveValue("");
    await expect(page.getByText("۲۰٪ تخفیف")).not.toBeVisible();
  });

  test("does not overflow horizontally on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto("/payment");

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });

    expect(hasHorizontalOverflow).toBe(false);
  });
});
