import { expect, test } from "@playwright/test";

test("auth supports email and keeps long profile state inside the viewport shell", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 667 });
  await page.route("**/api/auth/request-otp", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, expiresIn: 90, channel: "email" }) }));
  await page.route("**/api/auth/verify-otp", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ user: { profileCompleted: false }, isNewUser: true }) }));
  await page.goto("/auth");

  await page.getByRole("button", { name: "ایمیل" }).click();
  await page.getByPlaceholder("email@example.com").fill("user@example.com");
  await page.getByRole("button", { name: /دریافت کد ورود/ }).click();
  await expect(page.getByRole("heading", { name: /کد تایید/ })).toBeVisible();

  const digits = page.locator('input[aria-label^="رقم"]');
  await digits.first().focus();
  await page.keyboard.type("12345");
  await expect(digits.nth(4)).toHaveValue("5");
  await page.getByRole("button", { name: /تایید و ادامه/ }).click();
  await expect(page.getByRole("button", { name: /ورود به رواج/ })).toBeVisible();
  await page.getByRole("button", { name: "تیم یا کسب‌وکار" }).click();
  await expect(page.getByPlaceholder("مثلاً Flow")).toBeVisible();

  const metrics = await page.evaluate(() => ({
    documentHeight: document.documentElement.scrollHeight,
    bodyHeight: document.body.scrollHeight,
    viewportHeight: window.innerHeight,
    mainOverflowY: getComputedStyle(document.querySelector("main") as HTMLElement).overflowY,
  }));
  expect(metrics.documentHeight).toBeLessThanOrEqual(metrics.viewportHeight + 1);
  expect(metrics.bodyHeight).toBeLessThanOrEqual(metrics.viewportHeight + 1);
  expect(metrics.mainOverflowY).toBe("hidden");
});

test("auth returns an existing user to the protected destination", async ({ page }) => {
  await page.route("**/api/auth/request-otp", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, expiresIn: 90, channel: "sms" }) }));
  await page.route("**/api/auth/verify-otp", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ user: { profileCompleted: true } }) }));
  await page.goto("/auth?next=%2Fproducts%2Fsample");
  await page.getByPlaceholder("09123456789").fill("09123456789");
  await page.getByRole("button", { name: /دریافت کد ورود/ }).click();
  await page.locator('input[aria-label^="رقم"]').first().focus();
  await page.keyboard.type("12345");
  await page.getByRole("button", { name: /تایید و ادامه/ }).click();
  await expect(page).toHaveURL(/\/products\/sample$/, { timeout: 10_000 });
});

test("auth never creates page scroll in short portrait or landscape viewports", async ({ page }) => {
  for (const viewport of [{ width: 390, height: 520 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/auth");
    const receiveButton = page.getByRole("button", { name: /دریافت کد ورود/ });
    await expect(receiveButton).toBeVisible();

    const metrics = await page.evaluate(() => ({
      documentHeight: document.documentElement.scrollHeight,
      bodyHeight: document.body.scrollHeight,
      viewportHeight: window.innerHeight,
      overflowY: getComputedStyle(document.querySelector("main") as HTMLElement).overflowY,
    }));
    expect(metrics.documentHeight).toBeLessThanOrEqual(metrics.viewportHeight + 1);
    expect(metrics.bodyHeight).toBeLessThanOrEqual(metrics.viewportHeight + 1);
    expect(metrics.overflowY).toBe("hidden");
  }
});