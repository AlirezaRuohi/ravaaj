import { expect, test } from "@playwright/test";

test("legacy /auth2 redirects to the canonical /auth login", async ({ page }) => {
  await page.goto("/auth2");
  await expect(page).toHaveURL(/\/auth(?:[?#]|$)/);
  await expect(page.getByRole("tab", { name: "ایمیل" })).toBeVisible();
});

test("/auth clears an incorrect OTP and accepts the next code without requesting another", async ({ page }) => {
    let attempts = 0;
    await page.route("**/api/auth/request-otp", (handler) =>
      handler.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, expiresIn: 90, resendAfter: 90, channel: "email" }) }),
    );
    await page.route("**/api/auth/verify-otp", (handler) => {
      attempts += 1;
      return handler.fulfill({
        status: attempts === 1 ? 400 : 200,
        contentType: "application/json",
        body: JSON.stringify(attempts === 1
          ? { message: "کد واردشده درست نیست.", code: "OTP_INVALID_CODE" }
          : { user: { profileCompleted: false }, isNewUser: true }),
      });
    });

    await page.goto("/auth");
    await page.getByRole("tab", { name: "ایمیل" }).click();
    await page.getByPlaceholder("email@example.com").fill("user@example.com");
    await page.getByRole("button", { name: /دریافت کد ورود/ }).click();
    const digits = page.locator('input[aria-label^="رقم"]');
    await expect(digits).toHaveCount(5);
    await digits.first().focus();
    await page.keyboard.type("12345");
    await page.getByRole("button", { name: /تایید و ادامه/ }).click();
    await expect(page.getByText("کد واردشده درست نیست.")).toBeVisible();
    for (let i = 0; i < 5; i += 1) await expect(digits.nth(i)).toHaveValue("");
    await expect(digits.first()).toBeFocused();

    await page.keyboard.type("54321");
    await page.getByRole("button", { name: /تایید و ادامه/ }).click();
    await expect.poll(() => attempts).toBe(2);
    await expect(page.getByText("کد واردشده درست نیست.")).toHaveCount(0);
});
