import { expect, test } from "@playwright/test";

const apiTopup = {
  id: "fixture-topup",
  amount: 250000,
  cardNumber: "4111111111111111",
  cardholderName: "دارنده حساب نمونه",
  bankName: "بانک نمونه",
  expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
  status: "awaiting_receipt",
  hasReceipt: false,
  submittedAt: null,
  reviewReason: null,
  transferReference: null,
};

test("wallet topup checkout is centered and card transfer creates only a pending receipt journey", async ({ page }) => {
  let started = false;
  await page.route("**/api/payment-gateways", (route) => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ gateways: [] }),
  }));
  await page.route("**/api/me/wallet", (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ wallet: { cashBalance: 0, bonusBalance: 0, reservedCash: 0, reservedBonus: 0, availableTotal: 0 } }),
  }));
  await page.route("**/api/me/wallet/card-to-card", (route) => {
    if (route.request().method() === "GET") return route.fulfill({
      status: 200, contentType: "application/json", body: JSON.stringify({ available: true, topups: [] }),
    });
    const data = route.request().postDataJSON() as { amount?: number; attemptToken?: string };
    started = data.amount === 250000 && data.attemptToken === "fixture-attempt";
    return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, id: "fixture-topup" }) });
  });
  await page.route("**/api/me/wallet/card-to-card/fixture-topup", (route) => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ topup: apiTopup }),
  }));
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.goto("/payment/gateway?purpose=wallet_topup&amount=250000&title=wallet&attempt=fixture-attempt");
  await expect(page.getByText("کارت‌به‌کارت")).toBeVisible();
  const width = await page.locator("[data-testid=gateway-list]").evaluate((node) => node.getBoundingClientRect().width);
  expect(width).toBeGreaterThan(480);
  await page.getByRole("button", { name: "دریافت شماره کارت و ثبت رسید" }).click();
  await expect(page).toHaveURL(/\/payment\/card-to-card\/fixture-topup/);
  expect(started).toBe(true);
  await expect(page.getByText("در انتظار ارسال رسید")).toBeVisible();
});

test("receipt upload changes only the review status, never directly indicates wallet credit", async ({ page }) => {
  let submitted = false;
  await page.route("**/api/me/wallet/card-to-card/fixture-topup", (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ topup: { ...apiTopup, status: submitted ? "pending_review" : "awaiting_receipt", hasReceipt: submitted, submittedAt: submitted ? new Date().toISOString() : null } }),
  }));
  await page.route("**/api/me/wallet/card-to-card/fixture-topup/receipt", (route) => {
    submitted = true;
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      ok: true, status: "pending_review", message: "رسید ثبت شد و در انتظار بررسی ادمین است. هنوز مبلغی به کیف پول اضافه نشده است.",
    }) });
  });
  await page.goto("/payment/card-to-card/fixture-topup");
  await expect(page.getByRole("heading", { name: "بارگذاری رسید پرداخت" })).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: "receipt.png", mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/1awAAAAASUVORK5CYII=", "base64"),
  });
  await page.getByRole("button", { name: "ارسال رسید برای بررسی" }).click();
  await expect(page.getByText("رسید ثبت شده؛ در انتظار تأیید ادمین")).toBeVisible();
  await expect(page.getByText(/هنوز مبلغی به کیف پول اضافه نشده است/)).toBeVisible();
  await expect(page.getByRole("button", { name: "ارسال رسید برای بررسی" })).toHaveCount(0);
});

test("expired request never offers receipt submission", async ({ page }) => {
  await page.route("**/api/me/wallet/card-to-card/fixture-topup", (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ topup: { ...apiTopup, status: "expired", expiresAt: new Date(Date.now() - 1000).toISOString() } }),
  }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/payment/card-to-card/fixture-topup");
  await expect(page.getByText("مهلت ارسال رسید به پایان رسید")).toBeVisible();
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  expect(overflow).toBe(false);
});
