import { expect, test } from "@playwright/test";

const reward = {
  id: "reward-fixture",
  title: "همراهی آموزشی",
  amount: 250_000,
  baseAmount: 250_000,
  shippingCost: 0,
  requiresShipping: false,
  addressRequired: false,
  kind: "donation",
};

test("campaign card-to-card follows the receipt flow without pretending to settle a payment", async ({ page }) => {
  let captured: Record<string, unknown> = {};
  await page.route("**/api/payment-gateways?campaign=*", (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ gateways: [{
      key: "card-to-card", displayName: "کارت‌به‌کارت",
      description: "۱۵ دقیقه برای رسید و بررسی ادمین", brand: "ravaj", mode: "live",
    }] }),
  }));
  await page.route("**/api/hamrahi/**/checkout?reward=*", (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ campaign: { title: "همراهی نمونه" }, reward, walletAllowed: true, savedAddresses: [] }),
  }));
  await page.route("**/api/me/wallet", (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ wallet: { cashBalance: 0, bonusBalance: 0, reservedCash: 0, reservedBonus: 0, availableTotal: 0 } }),
  }));
  await page.route("**/api/payments", (route) => {
    captured = route.request().postDataJSON() as Record<string, unknown>;
    return route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ ok: true, status: "pending_gateway", redirectTo: "/payment/card-to-card/campaign-fixture" }),
    });
  });
  await page.route("**/api/me/wallet/card-to-card/campaign-fixture", (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ topup: {
      id: "campaign-fixture", purpose: "campaign_support", campaignTitle: "همراهی نمونه",
      campaignSlug: "test-campaign", amount: 250_000, cardNumber: "4111111111111111",
      cardholderName: "حساب نمونه", bankName: "بانک نمونه", status: "awaiting_receipt",
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
      hasReceipt: false, reviewReason: null,
    } }),
  }));
  await page.goto("/payment/gateway?campaign=test-campaign&reward=reward-fixture");
  await expect(page.getByText("کارت‌به‌کارت")).toBeVisible();
  await page.getByRole("button", { name: "دریافت شماره کارت و ثبت رسید" }).click();
  await expect(page).toHaveURL(/\/payment\/card-to-card\/campaign-fixture/);
  await expect(page.getByText("پرداخت همراهی با کارت‌به‌کارت")).toBeVisible();
  expect(captured.decision).toBe("manual");
  expect(captured.useWallet).toBe(false);
  expect(captured.rewardId).toBe("reward-fixture");
  expect(captured.campaignSlug).toBe("test-campaign");
});

test("authorized full-wallet campaign checkout works without an online payment gateway", async ({ page }) => {
  let captured: Record<string, unknown> = {};
  await page.route("**/api/payment-gateways?campaign=*", (route) => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({ gateways: [] }),
  }));
  await page.route("**/api/hamrahi/**/checkout?reward=*", (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ campaign: { title: "همراهی نمونه" }, reward, walletAllowed: true, savedAddresses: [] }),
  }));
  await page.route("**/api/me/wallet", (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ wallet: { cashBalance: 300_000, bonusBalance: 0, reservedCash: 0, reservedBonus: 0, availableTotal: 300_000 } }),
  }));
  await page.route("**/api/payments", (route) => {
    captured = route.request().postDataJSON() as Record<string, unknown>;
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, redirectTo: "/payment/success?order=wallet-fixture" }) });
  });
  await page.route("**/payment/success?order=wallet-fixture", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><html><body>test success</body></html>" }));
  await page.goto("/payment/gateway?campaign=test-campaign&reward=reward-fixture");
  await expect(page.getByLabel("استفاده از موجودی کیف پول")).toBeVisible();
  await page.getByLabel("استفاده از موجودی کیف پول").check();
  await page.getByRole("button", { name: "پرداخت از کیف پول" }).click();
  await expect.poll(() => captured.useWallet).toBe(true);
  expect(captured.decision).toBe("success");
  expect(captured.gatewayKey).toBeUndefined();
});
