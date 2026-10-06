import { expect, test, type Page, type Route } from "@playwright/test";

const user = {
  id: "user-notification-fixture",
  name: "کاربر آزمایشی رواج",
  username: "rawag_fixture",
  email: "fixture@example.com",
  emailVerifiedAt: "2026-10-01T12:00:00.000Z",
  phoneVerifiedAt: "2026-10-01T12:00:00.000Z",
  role: "both",
  phone: "09120000000",
  maskedPhone: "0912***0000",
  city: "تهران، تهران",
  address: "نشانی آزمایشی",
  postalCode: "1234567890",
  bio: "حساب آزمایشی برای بررسی رابط تنظیمات.",
  avatar: null,
  plusBadge: false,
  profileCompleted: true,
  profileCompletion: 100,
  createdAt: "2026-01-01T12:00:00.000Z",
  lastLoginAt: "2026-10-06T12:00:00.000Z",
};

const baseSettings = {
  version: 2,
  channels: { in_app: true, email: true, push: false, sms: false },
  categories: { content_review: { in_app: "inherit", email: "inherit", push: "inherit" } },
  events: {},
  quietHours: {
    enabled: false,
    start: "22:00",
    end: "08:00",
    timezone: "Asia/Tehran",
    channels: { email: true, push: true },
  },
  pushDetailMode: "private",
} as const;

const catalog = [
  {
    key: "content_review",
    events: [
      { type: "content.product.published", label: "انتشار محصول" },
      { type: "content.need.review.needs_changes", label: "نیاز به اصلاح محتوا" },
    ],
  },
];

async function mockSharedAccountApis(page: Page) {
  await page.route("**/api/auth/me", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ user }),
  }));
  await page.route("**/api/me/nav-badges", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ badges: {} }),
  }));
  await page.route(/\/api\/me\/notifications(?:\?.*)?$/, (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ notifications: [], unread: 0, loggedIn: true }),
  }));
  await page.route("**/api/analytics/product-events", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ ok: true, status: "accepted" }),
  }));
  await page.route("**/_vercel/insights/**", (route) => route.fulfill({ status: 204, body: "" }));
  await page.route("**/_vercel/speed-insights/**", (route) => route.fulfill({ status: 204, body: "" }));
  await page.route("**/api/me/creator-verification", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ state: "verified", missing: [] }),
  }));
  await page.route("**/api/me/settlement-account", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ iban: "", maskedIban: "", accountHolderName: "", status: "missing" }),
  }));
  await page.route("**/api/me/security/password", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ ok: true, schemaReady: true, hasPassword: true, changedAt: null }),
  }));
}

async function mockNotificationApis(page: Page, onPost?: (route: Route) => Promise<void> | void) {
  await page.route("**/api/auth/me", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ user }),
  }));
  await page.route(/\/api\/me\/notifications(?:\?.*)?$/, (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ notifications: [], unread: 0, loggedIn: true }),
  }));
  await page.route("**/api/analytics/product-events", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ ok: true, status: "accepted" }),
  }));
  await page.route("**/_vercel/insights/**", (route) => route.fulfill({ status: 204, body: "" }));
  await page.route("**/_vercel/speed-insights/**", (route) => route.fulfill({ status: 204, body: "" }));
  await page.route(/\/api\/me\/push-subscriptions(?:\?.*)?$/, (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ configured: true, publicKey: "BMockPublicKeyForE2E", devices: [] }),
  }));
  await page.route("**/api/me/notification-settings", async (route) => {
    if (route.request().method() === "POST") {
      if (onPost) return void await onPost(route);
      return void await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, settings: baseSettings, etag: 2, message: "تنظیمات اعلان ذخیره شد." }),
      });
    }
    return void await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        settings: baseSettings,
        etag: 1,
        catalog,
        capabilities: {
          verifiedEmail: true,
          email: "fixture@example.com",
          activePushDevices: 0,
          pushServerConfigured: true,
          smsAvailable: false,
        },
      }),
    });
  });
}

function collectConsoleFailures(page: Page) {
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(message.text());
  });
  return failures;
}

test("account owns only profile, security and activity; stale storage is repaired", async ({ page }) => {
  await mockSharedAccountApis(page);
  await page.addInitScript(() => localStorage.setItem("rawag-dashboard-account-settings-tab", "notifications"));
  const failures = collectConsoleFailures(page);

  await page.goto("/e2e-fixtures/notification-settings?panel=account");
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveCount(3);
  await expect(page.getByRole("tab", { name: /پروفایل و نشانی/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: /امنیت و احراز/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: /فعالیت اخیر/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: /اعلان/ })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("rawag-dashboard-account-settings-tab"))).toBe("profile");

  await page.getByRole("tab", { name: /امنیت و احراز/ }).click();
  await expect(page).toHaveURL(/accountTab=security/);
  await page.reload();
  await expect(page.getByRole("tab", { name: /امنیت و احراز/ })).toHaveAttribute("aria-selected", "true");

  await page.getByRole("tab", { name: /امنیت و احراز/ }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("tab", { name: /فعالیت اخیر/ })).toBeFocused();
  expect(failures).toEqual([]);
});

test("network failure rolls back and conflict adopts the newest server snapshot", async ({ page }) => {
  let postCount = 0;
  await mockNotificationApis(page, async (route) => {
    postCount += 1;
    if (postCount === 1) {
      await route.abort("failed");
      return;
    }
    const conflictSettings = {
      ...baseSettings,
      channels: { ...baseSettings.channels, in_app: false, email: false },
    };
    await route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({
        ok: false,
        code: "PREFERENCE_CONFLICT",
        settings: conflictSettings,
        etag: 7,
        message: "آخرین تنظیمات حساب را آوردیم.",
      }),
    });
  });
  await page.goto("/e2e-fixtures/notification-settings?panel=notifications&workspace=workspace-fixture");

  const inApp = page.getByRole("switch", { name: "دریافت اعلان از داخل رواج" });
  const email = page.getByRole("switch", { name: "دریافت اعلان از ایمیل" });
  await expect(inApp).toHaveAttribute("aria-checked", "true");

  await inApp.click();
  await expect(page.getByTestId("notification-settings-panel").getByRole("alert")).toContainText(/اتصال|ذخیره|دریافت تنظیمات/);
  await expect(inApp).toHaveAttribute("aria-checked", "true");

  await inApp.click();
  await expect(page.getByText("آخرین تنظیمات حساب را آوردیم.")).toBeVisible();
  await expect(inApp).toHaveAttribute("aria-checked", "false");
  await expect(email).toHaveAttribute("aria-checked", "false");
  expect(postCount).toBe(2);
});

test("invalid quiet-hours draft is local, actionable and is not posted", async ({ page }) => {
  let postCount = 0;
  await mockNotificationApis(page, async (route) => {
    postCount += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, settings: baseSettings, etag: postCount + 1 }),
    });
  });
  await page.goto("/e2e-fixtures/notification-settings?panel=notifications");

  const timezone = page.getByLabel("منطقه زمانی");
  await timezone.fill("Not/A_Real_Zone");
  await timezone.blur();
  await expect(page.getByText(/منطقه زمانی معتبر/)).toBeVisible();
  expect(postCount).toBe(0);
});


test("legacy notification URL normalization stays stable through direct load, refresh and Back/Forward", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto("/e2e-fixtures/notification-settings?panel=legacy&view=account&accountTab=notifications&workspace=workspace-fixture");
  await expect(page).toHaveURL(/view=notification-settings/);
  expect(new URL(page.url()).searchParams.has("accountTab")).toBe(false);
  expect(new URL(page.url()).searchParams.get("workspace")).toBe("workspace-fixture");
  await expect(page.getByTestId("legacy-view")).toHaveText("notification-settings");
  await expect(page.getByTestId("legacy-workspace")).toHaveText("workspace-fixture");
  await expect(page.getByTestId("legacy-account-tab")).toHaveText("");

  await page.reload();
  await expect(page.getByTestId("legacy-view")).toHaveText("notification-settings");

  await page.evaluate(() => {
    window.history.pushState({}, "", "/e2e-fixtures/notification-settings?panel=legacy&view=account&accountTab=notifications&workspace=workspace-fixture");
    window.history.pushState({}, "", "/e2e-fixtures/notification-settings?panel=legacy&view=notifications&workspace=workspace-fixture");
  });
  await page.goBack();
  await expect(page).toHaveURL(/view=notification-settings/);
  expect(new URL(page.url()).searchParams.has("accountTab")).toBe(false);
  expect(new URL(page.url()).searchParams.get("workspace")).toBe("workspace-fixture");
  await expect(page.getByTestId("legacy-view")).toHaveText("notification-settings");

  await page.goForward();
  await expect(page).toHaveURL(/view=notifications/);
  await expect(page.getByTestId("legacy-view")).toHaveText("notifications");
});

for (const viewport of [
  { width: 320, height: 720 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 768, height: 900 },
  { width: 1024, height: 900 },
  { width: 1440, height: 900 },
]) {
  test(`notification settings stay responsive at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockNotificationApis(page);
    const failures = collectConsoleFailures(page);
    await page.goto("/e2e-fixtures/notification-settings?panel=notifications&workspace=workspace-fixture");
    await expect(page.getByTestId("notification-settings-panel")).toBeVisible();

    const overflow = await page.evaluate(() => ({
      documentScrollWidth: document.documentElement.scrollWidth,
      documentClientWidth: document.documentElement.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
      bodyClientWidth: document.body.clientWidth,
    }));
    expect(overflow.documentScrollWidth).toBeLessThanOrEqual(overflow.documentClientWidth + 1);
    expect(overflow.bodyScrollWidth).toBeLessThanOrEqual(overflow.bodyClientWidth + 1);

    const controls = page.locator('[data-testid="notification-settings-panel"] button:visible, [data-testid="notification-settings-panel"] select:visible, [data-testid="notification-settings-panel"] input:visible');
    const count = await controls.count();
    for (let index = 0; index < count; index += 1) {
      const box = await controls.nth(index).boundingBox();
      if (!box) continue;
      expect(box.height).toBeGreaterThanOrEqual(43);
    }
    expect(failures).toEqual([]);

    if (viewport.width === 390) {
      await page.screenshot({ path: "test-results/notification-settings-mobile.png", fullPage: true });
    }
    if (viewport.width === 1440) {
      await page.screenshot({ path: "test-results/notification-settings-desktop.png", fullPage: true });
    }
  });
}

test("notification settings survive a 200 percent zoom equivalent without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockNotificationApis(page);
  await page.goto("/e2e-fixtures/notification-settings?panel=notifications");
  await page.addStyleTag({ content: "html { zoom: 2; }" });
  await page.getByText("زمان و حریم خصوصی", { exact: true }).scrollIntoViewIfNeeded();

  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    bodyScrollWidth: document.body.scrollWidth,
    bodyClientWidth: document.body.clientWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
  expect(metrics.bodyScrollWidth).toBeLessThanOrEqual(metrics.bodyClientWidth + 1);
});
