import { expect, test, type Page } from "@playwright/test";

type CapturedEvent = {
  eventId: string;
  eventType: string;
  productSlug?: string;
  exposureId?: string;
  context?: {
    anonymousId?: string;
    sessionId?: string;
    referrerHost?: string | null;
    acquisitionChannel?: string;
    discoveryPlacement?: string | null;
    entryPath?: string;
    discoveryPath?: string | null;
    utmSource?: string | null;
    utmCampaign?: string | null;
  };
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


test("prefetching the guarded product target does not create a product view", async ({ page }) => {
  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics");
  await page.getByTestId("prefetch-target-link").hover();
  await page.waitForTimeout(1200);

  expect(
    events.some(
      (event) =>
        event.eventType === "view_product" &&
        event.productSlug === "fixture-prefetch-product",
    ),
  ).toBe(false);
});

test("hidden product page waits until visible before emitting the valid view", async ({ page }) => {
  await page.addInitScript(() => {
    let visibility = "hidden";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibility,
    });
    Object.defineProperty(window, "__rawagSetVisibility", {
      configurable: true,
      value: (value: string) => {
        visibility = value;
      },
    });
  });

  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics");
  await page.waitForTimeout(250);
  expect(events.filter((event) => event.eventType === "view_product")).toHaveLength(0);

  await page.evaluate(() => {
    const target = window as Window & { __rawagSetVisibility?: (value: string) => void };
    target.__rawagSetVisibility?.("visible");
    document.dispatchEvent(new Event("visibilitychange"));
  });

  await expect.poll(
    () => events.filter((event) => event.eventType === "view_product").length,
  ).toBe(1);
});

test("three product views in one active browser session keep one session identity", async ({ page }) => {
  const events = await captureAnalytics(page);

  for (let index = 1; index <= 3; index += 1) {
    await page.goto("/__e2e/product-analytics");
    await expect.poll(
      () =>
        events.filter(
          (event) =>
            event.eventType === "view_product" &&
            event.productSlug === "fixture-detail-product",
        ).length,
    ).toBe(index);
  }

  const views = events.filter(
    (event) =>
      event.eventType === "view_product" &&
      event.productSlug === "fixture-detail-product",
  );
  expect(new Set(views.map((event) => event.eventId)).size).toBe(3);
  expect(new Set(views.map((event) => event.context?.sessionId)).size).toBe(1);
  expect(new Set(views.map((event) => event.context?.anonymousId)).size).toBe(1);
});

test("UTM acquisition and internal discovery remain independent", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "rawag.analytics.discovery.v2",
      JSON.stringify([
        {
          productId: null,
          productSlug: "fixture-detail-product",
          discoveryPlacement: "search",
          discoveryPath: "/search",
          placementId: "search-result-1",
          discoveryAt: new Date().toISOString(),
          expiresAt: Date.now() + 60_000,
        },
      ]),
    );
  });

  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics?utm_source=launch&utm_medium=cpc");

  await expect.poll(
    () => events.filter((event) => event.eventType === "view_product").length,
  ).toBe(1);
  const view = events.find((event) => event.eventType === "view_product");
  expect(view?.context?.acquisitionChannel).toBe("campaign");
  expect(view?.context?.discoveryPlacement).toBe("search");
});

test("no referrer and no UTM stays direct_or_unknown", async ({ page }) => {
  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics");
  await expect.poll(
    () => events.filter((event) => event.eventType === "view_product").length,
  ).toBe(1);
  const view = events.find((event) => event.eventType === "view_product");
  expect(view?.context?.referrerHost).toBeNull();
  expect(view?.context?.acquisitionChannel).toBe("direct_or_unknown");
});

test("www.rawag.ir referrer is treated as the configured internal site", async ({ page }) => {
  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics", {
    referer: "https://www.rawag.ir/products",
  });
  await expect.poll(
    () => events.filter((event) => event.eventType === "view_product").length,
  ).toBe(1);
  const view = events.find((event) => event.eventType === "view_product");
  expect(view?.context?.referrerHost).toBeNull();
  expect(view?.context?.acquisitionChannel).toBe("direct_or_unknown");
});

test("middle click captures product discovery without fabricating a card click", async ({ page }) => {
  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics");

  await page.getByTestId("fixture-visible-card").dispatchEvent("pointerdown", {
    button: 1,
    bubbles: true,
  });
  await page.waitForTimeout(100);

  const discovery = await page.evaluate(() => {
    const raw = localStorage.getItem("rawag.analytics.discovery.v2");
    return raw ? JSON.parse(raw) as Array<Record<string, unknown>> : [];
  });
  expect(
    discovery.some(
      (item) =>
        item.productSlug === "fixture-visible-product" &&
        item.discoveryPlacement === "products",
    ),
  ).toBe(true);
  expect(
    events.some(
      (event) =>
        event.eventType === "click_card_product" &&
        event.productSlug === "fixture-visible-product",
    ),
  ).toBe(false);
});

test("expired discovery context is ignored instead of being attributed to a new view", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "rawag.analytics.discovery.v2",
      JSON.stringify([
        {
          productId: null,
          productSlug: "fixture-detail-product",
          discoveryPlacement: "search",
          discoveryPath: "/search",
          placementId: "expired-search-result",
          discoveryAt: new Date(Date.now() - 60_000).toISOString(),
          expiresAt: Date.now() - 1,
        },
      ]),
    );
  });

  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics");
  await expect.poll(
    () => events.filter((event) => event.eventType === "view_product").length,
  ).toBe(1);
  const view = events.find((event) => event.eventType === "view_product");
  expect(view?.context?.discoveryPlacement).toBe("direct");
});


test("sensitive query parameters never enter analytics paths or payload", async ({ page }) => {
  const events = await captureAnalytics(page);
  await page.goto(
    "/__e2e/product-analytics?token=super-secret-token&email=user%40example.com&utm_source=launch&utm_campaign=phase5",
  );

  await expect.poll(
    () => events.filter((event) => event.eventType === "view_product").length,
  ).toBe(1);

  const view = events.find((event) => event.eventType === "view_product");
  expect(view?.context?.entryPath).toBe("/__e2e/product-analytics");
  expect(view?.context?.discoveryPath).toBe("/__e2e/product-analytics");
  expect(view?.context?.utmSource).toBe("launch");
  expect(view?.context?.utmCampaign).toBe("phase5");

  const serialized = JSON.stringify(view);
  expect(serialized).not.toContain("super-secret-token");
  expect(serialized).not.toContain("user@example.com");
});


test("site-entry UTM survives a non-product route before the first product view", async ({ page }) => {
  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics/entry?utm_source=blog-launch&utm_medium=email&utm_campaign=entry-test");
  await page.getByTestId("entry-to-product").click();

  await expect.poll(
    () =>
      events.filter(
        (event) =>
          event.eventType === "view_product" &&
          event.productSlug === "fixture-prefetch-product",
      ).length,
  ).toBe(1);

  const view = events.find(
    (event) =>
      event.eventType === "view_product" &&
      event.productSlug === "fixture-prefetch-product",
  );
  expect(view?.context?.acquisitionChannel).toBe("campaign");
  expect(view?.context?.utmSource).toBe("blog-launch");
  expect(view?.context?.utmCampaign).toBe("entry-test");
  expect(view?.context?.entryPath).toBe("/__e2e/product-analytics/entry");
});

test("card impression clock pauses while the document is hidden", async ({ page }) => {
  await page.addInitScript(() => {
    let visibility = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibility,
    });
    Object.defineProperty(window, "__rawagSetVisibility", {
      configurable: true,
      value: (value: string) => {
        visibility = value;
      },
    });
  });

  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics");
  await page.waitForTimeout(450);

  await page.evaluate(() => {
    const target = window as Window & { __rawagSetVisibility?: (value: string) => void };
    target.__rawagSetVisibility?.("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });

  await page.waitForTimeout(1100);
  expect(
    events.some(
      (event) =>
        event.eventType === "impression_card_product" &&
        event.productSlug === "fixture-visible-product",
    ),
  ).toBe(false);

  await page.evaluate(() => {
    const target = window as Window & { __rawagSetVisibility?: (value: string) => void };
    target.__rawagSetVisibility?.("visible");
    document.dispatchEvent(new Event("visibilitychange"));
  });

  await expect.poll(
    () =>
      events.filter(
        (event) =>
          event.eventType === "impression_card_product" &&
          event.productSlug === "fixture-visible-product",
      ).length,
    { timeout: 2500 },
  ).toBe(1);
});


test("share copy success records intent and copy success only after clipboard resolves", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async () => undefined },
    });
  });
  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics");
  await page.getByTestId("share-copy").click();

  await expect.poll(
    () => events.filter((event) => event.productSlug === "fixture-share-product").length,
  ).toBe(2);
  expect(
    events
      .filter((event) => event.productSlug === "fixture-share-product")
      .map((event) => event.eventType),
  ).toEqual(["intent_share_product", "success_copy_share_product"]);
});

test("share copy failure records intent without fabricating success", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async () => { throw new Error("denied"); } },
    });
  });
  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics");
  await page.getByTestId("share-copy").click();
  await page.waitForTimeout(250);

  const shareEvents = events.filter((event) => event.productSlug === "fixture-share-product");
  expect(shareEvents.map((event) => event.eventType)).toEqual(["intent_share_product"]);
});

test("native share success and cancellation are distinguished", async ({ page }) => {
  await page.addInitScript(() => {
    let shouldResolve = true;
    Object.defineProperty(window, "__setShareResult", {
      configurable: true,
      value: (value: boolean) => { shouldResolve = value; },
    });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async () => {
        if (!shouldResolve) throw new DOMException("cancelled", "AbortError");
      },
    });
  });
  const events = await captureAnalytics(page);
  await page.goto("/__e2e/product-analytics");

  await page.getByTestId("share-native").click();
  await expect.poll(
    () =>
      events.filter(
        (event) =>
          event.productSlug === "fixture-share-product" &&
          event.eventType === "success_native_share_product",
      ).length,
  ).toBe(1);

  await page.evaluate(() => {
    const target = window as Window & { __setShareResult?: (value: boolean) => void };
    target.__setShareResult?.(false);
  });
  await page.getByTestId("share-native").click();
  await page.waitForTimeout(250);

  const shareEvents = events.filter((event) => event.productSlug === "fixture-share-product");
  expect(shareEvents.filter((event) => event.eventType === "intent_share_product")).toHaveLength(2);
  expect(shareEvents.filter((event) => event.eventType === "success_native_share_product")).toHaveLength(1);
});
