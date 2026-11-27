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

test.describe("mobile email OTP", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("accepts the full pasted code in any box and respects the server cooldown", async ({ page }) => {
    const submittedCodes: string[] = [];
    let sends = 0;
    await page.clock.install();
    await page.route("**/api/auth/request-otp", (route) => {
      sends += 1;
      return route.fulfill({ json: { ok: true, expiresIn: 90, resendAfter: 1, channel: "email" } });
    });
    await page.route("**/api/auth/verify-otp", (route) => {
      submittedCodes.push(route.request().postDataJSON().code);
      return submittedCodes.length === 4
        ? route.fulfill({ status: 429, headers: { "Retry-After": "120" }, json: {
            code: "OTP_VERIFICATION_LOCKED", message: "پس از پایان زمان کد تازه بگیر.", retryAfter: 120,
          } })
        : route.fulfill({ status: 400, json: { code: "OTP_INVALID_CODE", message: "کد واردشده درست نیست." } });
    });

    await page.goto("/auth");
    await page.getByRole("tab", { name: "ایمیل" }).click();
    await page.getByPlaceholder("email@example.com").fill("user@example.com");
    await page.getByRole("button", { name: /دریافت کد ورود/ }).click();

    const digits = page.locator('input[aria-label^="رقم"]');
    const verify = page.getByRole("button", { name: /تایید و ادامه/ });
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const target = digits.nth(2);
      await target.focus();
      if (attempt === 0) {
        await target.evaluate((input) => {
          const clipboardData = new DataTransfer();
          clipboardData.setData("text/plain", " ۱۲ ٣۴۵\n");
          input.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
        });
      } else {
        // Mobile keyboards can insert the complete code without a clipboard event.
        await page.keyboard.insertText("۱۲۳۴۵");
      }
      await expect(digits.nth(4)).toHaveValue("5");
      await verify.click();
      if (attempt < 3) await expect(page.getByText("کد واردشده درست نیست.")).toBeVisible();
    }

    expect(submittedCodes).toEqual(["12345", "12345", "12345", "12345"]);
    const lock = page.getByRole("status").getByText("به‌دلیل چند تلاش ناموفق", { exact: false });
    await expect(lock).toBeVisible();
    await expect(page.locator('input[aria-label^="رقم"]:disabled')).toHaveCount(5);
    await expect(verify).toBeDisabled();
    await expect(page.getByRole("button", { name: /ارسال دوباره/ })).toBeDisabled();

    await page.reload();
    await expect(lock).toBeVisible();
    await expect(page.locator('input[aria-label^="رقم"]:disabled')).toHaveCount(5);
    await page.clock.fastForward(121_000);
    await expect(lock).toHaveCount(0);
    await page.getByRole("button", { name: /ارسال دوباره/ }).click();
    await expect.poll(() => sends).toBe(2);
    await expect(digits.first()).toBeEnabled();
  });
});
