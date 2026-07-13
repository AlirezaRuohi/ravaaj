import { expect, test } from "@playwright/test";

test.describe("safe payment entry page", () => {
  test("never renders a fabricated order and points to real payable entities", async ({ page }) => {
    await page.goto("/payment");

    await expect(page.getByRole("heading", { name: "پرداخت آزمایشی رواج" })).toBeVisible();
    await expect(page.getByText("اشتراک ویژه ۳۰ روزه")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /همراهی‌ها/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /نیازها/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /محصولات/ })).toBeVisible();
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
  await page.route("**/api/payment-gateways", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ gateways: [{ key: "ravaj-demo", displayName: "درگاه آزمایشی رواج", provider: "demo", mode: "sandbox", description: "ویژه کاربران تست" }] }) }));
  await page.route("**/api/payments", async (route) => {
    const body = route.request().postDataJSON() as { gatewayKey?: string };
    submittedGateway = body.gatewayKey ?? "";
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, demo: true, redirectTo: "/products" }) });
  });
  await page.goto("/payment/gateway?amount=100000&title=test");
  await expect(page.getByText("درگاه آزمایشی رواج")).toBeVisible();
  await page.getByRole("button", { name: "تایید پرداخت" }).click();
  await expect(page).toHaveURL(/\/products$/);
  expect(submittedGateway).toBe("ravaj-demo");
});
