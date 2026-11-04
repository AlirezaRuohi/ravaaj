import { expect, test } from "@playwright/test";

test.describe("safe payment entry page", () => {
  test("never renders a fabricated order and points to real payable entities", async ({ page }) => {
    await page.goto("/payment");

    await expect(page.getByRole("heading", { name: "پرداخت امن رواج" })).toBeVisible();
    await expect(page.getByText("اشتراک ویژه ۳۰ روزه")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /شارژ کیف پول/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /همراهی‌ها/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /خدمات حرفه‌ای/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /حمایت از نیازها/ })).toBeVisible();
    await expect(page.getByText(/حمایت مالی از نیازها فقط در صورت فعال بودن قابلیت/)).toBeVisible();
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

test("gateway page shows only the API-authorized choices and submits the selected key", async ({ page }) => {
  let submittedGateway = "";
  await page.route("**/api/payment-gateways", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      gateways: [
        { key: "ravaj-demo", displayName: "درگاه پرداخت رواج", description: "پرداخت امن از طریق درگاه انتخاب‌شده", brand: "ravaj" },
        { key: "zarinpal-main", displayName: "زرین‌پال", description: "پرداخت با کارت‌های عضو شتاب", brand: "zarinpal" },
      ],
    }),
  }));
  await page.route("**/api/payments", async (route) => {
    const body = route.request().postDataJSON() as { gatewayKey?: string };
    submittedGateway = body.gatewayKey ?? "";
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, redirectTo: "/products" }) });
  });
  // This test owns the payment hand-off contract, not the rendering cost of the
  // public products page. Keep the redirect target deterministic in CI.
  await page.route("**/products", (route) => route.fulfill({
    status: 200,
    contentType: "text/html",
    body: "<!doctype html><html><body>products redirect target</body></html>",
  }));
  await page.goto("/payment/gateway?amount=100000&title=test&need=test-need");
  await expect(page.getByText("درگاه پرداخت رواج")).toBeVisible();
  await expect(page.getByText("زرین‌پال")).toBeVisible();
  await page.getByText("زرین‌پال").click();
  await Promise.all([
    page.waitForURL(/\/products$/, { timeout: 15_000 }),
    page.getByRole("button", { name: "ادامه و پرداخت" }).click(),
  ]);
  await expect.poll(() => submittedGateway).toBe("zarinpal-main");
});
