import { expect, test, type Page } from "@playwright/test";

type CapturedEvent = {
  eventId: string;
  eventType: string;
  productSlug?: string;
  exposureId?: string;
};

async function captureAnalytics(
  page: Page,
  responder?: (event: CapturedEvent, index: number) => number,
) {
  const events: CapturedEvent[] = [];
  await page.route("**/api/analytics/product-events", async (route) => {
    const event = route.request().postDataJSON() as CapturedEvent;
    events.push(event);
    const status = responder?.(event, events.length - 1) ?? 201;
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(
        status >= 200 && status < 300
          ? { ok: true, status: "accepted", reason: "none" }
          : { ok: false, reason: "test_failure" },
      ),
    });
  });
  return events;
}

test("product detail records one visible view and does not duplicate on page lifecycle events", async ({ page }) => {
  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics");

  await expect.poll(
    () => events.filter((event) => event.eventType === "view_product").length,
  ).toBe(1);

  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent("pageshow"));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(250);

  const views = events.filter((event) => event.eventType === "view_product");
  expect(views).toHaveLength(1);
  expect(views[0]?.productSlug).toBe("fixture-detail-product");
});

test("off-viewport product card waits for real visibility before recording an impression", async ({ page }) => {
  const events = await captureAnalytics(page);
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto("/__e2e/product-analytics");

  await page.waitForTimeout(1200);
  expect(
    events.some(
      (event) =>
        event.eventType === "impression_card_product" &&
        event.productSlug === "fixture-below-product",
    ),
  ).toBe(false);

  await page.getByTestId("fixture-below-card").scrollIntoViewIfNeeded();
  await expect.poll(
    () =>
      events.filter(
        (event) =>
          event.eventType === "impression_card_product" &&
          event.productSlug === "fixture-below-product",
      ).length,
    { timeout: 3000 },
  ).toBe(1);
});

test("click before impression threshold records click without fabricating an impression", async ({ page }) => {
  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics");

  await page.getByTestId("fixture-visible-card").click();
  await expect.poll(
    () =>
      events.filter(
        (event) =>
          event.eventType === "click_card_product" &&
          event.productSlug === "fixture-visible-product",
      ).length,
  ).toBe(1);

  expect(
    events.some(
      (event) =>
        event.eventType === "impression_card_product" &&
        event.productSlug === "fixture-visible-product",
    ),
  ).toBe(false);
});

test("network retry reuses the same product view eventId", async ({ page }) => {
  let failed = false;
  const events = await captureAnalytics(page, (event) => {
    if (event.eventType === "view_product" && !failed) {
      failed = true;
      return 500;
    }
    return 201;
  });

  await page.goto("/__e2e/product-analytics");
  await expect.poll(
    () => events.filter((event) => event.eventType === "view_product").length,
  ).toBe(1);

  await page.evaluate(() => window.dispatchEvent(new Event("online")));

  await expect.poll(
    () => events.filter((event) => event.eventType === "view_product").length,
    { timeout: 3000 },
  ).toBeGreaterThanOrEqual(2);

  const viewIds = new Set(
    events
      .filter((event) => event.eventType === "view_product")
      .map((event) => event.eventId),
  );
  expect(viewIds.size).toBe(1);
});
