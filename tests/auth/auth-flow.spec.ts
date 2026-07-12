import { expect, test } from "@playwright/test";

test("auth supports email and keeps the page itself fixed on a short mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 667 });
  await page.route("**/api/auth/request-otp", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, expiresIn: 90, channel: "email" }) }));
  await page.route("**/api/auth/verify-otp", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ user: { profileCompleted: false }, isNewUser: true }) }));
  await page.goto("/auth");

  await page.getByRole("button", { name: "ایمیل" }).click();
  await page.getByPlaceholder("name@example.com").fill("user@example.com");
  await page.getByRole("button", { name: /دریافت کد ورود/ }).click();
  await expect(page.getByRole("heading", { name: /کد تایید/ })).toBeVisible();

  const digits = page.locator('input[inputmode="numeric"]');
  for (let index = 0; index < 5; index += 1) await digits.nth(index).fill(String(index + 1));
  await page.getByRole("button", { name: /تایید و ادامه/ }).click();
  await expect(page.getByRole("button", { name: /ورود به رواج/ })).toBeVisible();

  const pageScrolls = await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight + 1);
  expect(pageScrolls).toBe(false);
});
