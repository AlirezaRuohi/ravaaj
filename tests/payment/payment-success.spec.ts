import { expect, test } from "@playwright/test";

test("payment success page renders the main sections", async ({ page }) => {
  await page.goto("/payment/success");

  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: /پرداخت با موفقیت انجام شد/ })).toBeVisible();
  await expect(page.getByText("RVJ-48291")).toBeVisible();
  await expect(page.getByText("۳,۷۸۰,۰۰۰ تومان")).toBeVisible();
  await expect(page.getByText("example@gmail.com")).toBeVisible();
  await expect(page.getByText("۰۹۱۲۳۴۵۶۷۸۹")).toBeVisible();
  await expect(page.getByText("ثبت آزمایشی موفق")).toBeVisible();
  await expect(page.getByText("رسید آزمایشی در حساب شما ثبت شد و از بخش پرداخت‌ها قابل مشاهده است.")).toBeVisible();
  await expect(page.getByRole("link", { name: /مشاهده سفارش/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /دانلود فاکتور/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /بازگشت به محصولات/ })).toBeVisible();
});

test("payment success page includes safe SEO metadata", async ({ page }) => {
  await page.goto("/payment/success");

  await expect(page).toHaveTitle(/پرداخت موفق/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator('script[type="application/ld\\+json"]')).toHaveCount(1);
});

test("payment success page has no horizontal overflow on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/payment/success");

  const hasNoHorizontalOverflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1;
  });

  expect(hasNoHorizontalOverflow).toBeTruthy();
  await expect(page.getByRole("link", { name: /مشاهده سفارش/ })).toBeVisible();
  await expect(page.getByText("شماره موبایل:")).toBeVisible();
});

test("payment success page remains responsive on tablet", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/payment/success");

  const hasNoHorizontalOverflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1;
  });

  expect(hasNoHorizontalOverflow).toBeTruthy();
});

test("copy order code button works when clipboard is available", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/payment/success");

  await page.getByLabel("کپی کد سفارش").click();
  await expect(page.getByText("کپی شد")).toBeVisible();
});
