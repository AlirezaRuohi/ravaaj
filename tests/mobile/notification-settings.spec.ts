import { expect, test, type Page, type Route } from "@playwright/test";

type Override = "on" | "off" | "inherit";
type Settings = {
  version: 2;
  channels: { in_app: boolean; email: boolean; push: boolean; sms: boolean };
  categories: Record<string, Record<string, Override>>;
  events: Record<string, Record<string, Override>>;
  quietHours: {
    enabled: boolean;
    start: string;
    end: string;
    timezone: string;
    channels: { email: boolean; push: boolean };
  };
  pushDetailMode: "private" | "title";
};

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

function defaults(inApp = true, email = true, push = true) {
  return { in_app: inApp, email, push };
}

const contentEvents = [
  ["content.product.review.approved", "تأیید محصول"],
  ["content.product.published", "انتشار محصول"],
  ["content.product.review.needs_changes", "اصلاح محصول"],
  ["content.product.review.rejected", "رد محصول"],
  ["content.product.submitted", "ارسال محصول برای بررسی"],
  ["content.product.resubmitted", "ارسال مجدد محصول"],
  ["content.need.review.approved", "تأیید نیاز"],
  ["content.need.published", "انتشار نیاز"],
  ["content.need.review.needs_changes", "اصلاح نیاز"],
  ["content.need.review.rejected", "رد نیاز"],
  ["content.need.submitted", "ارسال نیاز برای بررسی"],
  ["content.need.resubmitted", "ارسال مجدد نیاز"],
  ["content.campaign.review.approved", "تأیید همراهی"],
  ["content.campaign.published", "انتشار همراهی"],
  ["content.campaign.review.needs_changes", "اصلاح همراهی"],
  ["content.campaign.review.rejected", "رد همراهی"],
  ["content.campaign.submitted", "ارسال همراهی برای بررسی"],
  ["content.campaign.resubmitted", "ارسال مجدد همراهی"],
].map(([type, label]) => ({ type, label, defaultChannels: defaults() }));

const catalog = [
  { key: "content_review", events: contentEvents },
  {
    key: "payments_rewards",
    events: [
      { type: "payment.succeeded", label: "پرداخت موفق", defaultChannels: defaults() },
      { type: "payment.refunded", label: "بازپرداخت", defaultChannels: defaults() },
      { type: "payment.action_required", label: "پرداخت نیازمند اقدام", defaultChannels: defaults() },
      { type: "reward.ready", label: "پاداش آماده", defaultChannels: defaults() },
      { type: "reward.shipped", label: "پاداش ارسال شد", defaultChannels: defaults() },
    ],
  },
  {
    key: "support",
    events: [{ type: "support.reply", label: "پاسخ پشتیبانی", defaultChannels: defaults() }],
  },
  {
    key: "subscription_access",
    events: [
      { type: "identity.access.changed", label: "تغییر دسترسی هویت", defaultChannels: defaults() },
      { type: "subscription.plus.started", label: "شروع پلاس", defaultChannels: defaults() },
      { type: "subscription.plus.ending_soon", label: "پایان نزدیک پلاس", defaultChannels: defaults() },
      { type: "subscription.plus.ended", label: "پایان پلاس", defaultChannels: defaults() },
    ],
  },
  {
    key: "account_security",
    events: [{ type: "account.security.changed", label: "تغییر امنیت حساب", defaultChannels: defaults() }],
  },
  {
    key: "activity_digest",
    events: [{ type: "activity.weekly_digest", label: "جمع‌بندی هفتگی", defaultChannels: defaults(false, true, false) }],
  },
];

function makeSettings(): Settings {
  return {
    version: 2,
    channels: { in_app: true, email: true, push: false, sms: false },
    categories: {},
    events: {},
    quietHours: {
      enabled: false,
      start: "22:00",
      end: "08:00",
      timezone: "Asia/Tehran",
      channels: { email: true, push: true },
    },
    pushDetailMode: "private",
  };
}

function mergeSettings(current: Settings, patch: Partial<Settings>): Settings {
  const next: Settings = structuredClone(current);
  if (patch.channels) next.channels = { ...next.channels, ...patch.channels };
  if (patch.categories) {
    for (const [key, value] of Object.entries(patch.categories)) {
      next.categories[key] = { ...(next.categories[key] ?? {}), ...(value ?? {}) };
    }
  }
  if (patch.events) {
    for (const [key, value] of Object.entries(patch.events)) {
      next.events[key] = { ...(next.events[key] ?? {}), ...(value ?? {}) };
    }
  }
  if (patch.quietHours) {
    next.quietHours = {
      ...next.quietHours,
      ...patch.quietHours,
      channels: {
        ...next.quietHours.channels,
        ...(patch.quietHours.channels ?? {}),
      },
    };
  }
  if (patch.pushDetailMode) next.pushDetailMode = patch.pushDetailMode;
  return next;
}

type MockOptions = {
  verifiedEmail?: boolean;
  deviceMode?: "empty" | "active";
  initialSettings?: Settings;
  onPost?: (route: Route, state: MockState) => Promise<void> | void;
};

type MockState = {
  settings: Settings;
  etag: number;
  postCount: number;
  deviceMode: "empty" | "active";
};

async function mockGlobalApis(page: Page) {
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
}

async function mockNotificationApis(page: Page, options: MockOptions = {}) {
  await mockGlobalApis(page);
  const state: MockState = {
    settings: structuredClone(options.initialSettings ?? makeSettings()),
    etag: 1,
    postCount: 0,
    deviceMode: options.deviceMode ?? "empty",
  };

  await page.route(/\/api\/me\/push-subscriptions(?:\?.*)?$/, (route) => {
    const url = new URL(route.request().url());
    const installationId = url.searchParams.get("installationId") || "fixture-installation";
    const devices = state.deviceMode === "active"
      ? [{
          id: "device-fixture-1",
          deviceName: "Windows · Chrome با نام بسیار طولانی برای بررسی شکست متن",
          status: "active",
          generation: 1,
          lastSeenAt: "2026-10-06T18:30:00.000Z",
          revokedAt: null,
          createdAt: "2026-10-01T10:00:00.000Z",
          current: true,
          installationId,
        }]
      : [];
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        configured: true,
        publicKey: "BMockPublicKeyForE2E",
        maxDevices: 6,
        devices,
      }),
    });
  });

  await page.route("**/api/me/push-subscriptions/test", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ message: "اعلان آزمایشی ارسال شد." }),
  }));

  await page.route("**/api/me/notification-settings", async (route) => {
    if (route.request().method() === "POST") {
      state.postCount += 1;
      if (options.onPost) {
        await options.onPost(route, state);
        return;
      }
      const requestBody = route.request().postDataJSON() as { etag: number; patch: Partial<Settings> };
      if (requestBody.etag !== state.etag) {
        await route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({
            code: "PREFERENCE_CONFLICT",
            settings: state.settings,
            etag: state.etag,
            message: "آخرین تنظیمات حساب را آوردیم.",
          }),
        });
        return;
      }
      state.settings = mergeSettings(state.settings, requestBody.patch);
      state.etag += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          settings: state.settings,
          etag: state.etag,
          message: "ذخیره شد",
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        settings: state.settings,
        etag: state.etag,
        catalog,
        capabilities: {
          verifiedEmail: options.verifiedEmail !== false,
          email: options.verifiedEmail === false ? null : "fixture.long.email.address@example.com",
          activePushDevices: state.deviceMode === "active" ? 1 : 0,
          pushServerConfigured: true,
          smsAvailable: false,
        },
      }),
    });
  });

  return state;
}

function collectConsoleFailures(page: Page) {
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(message.text());
  });
  return failures;
}

async function openSettings(page: Page, query = "") {
  await page.goto("/e2e-fixtures/notification-settings?panel=notifications&view=notification-settings" + query);
  await expect(page.getByTestId("notification-settings-panel")).toBeVisible();
}

test("fresh entry shows only delivery methods and URL tabs survive refresh and Back/Forward", async ({ page }) => {
  const state = await mockNotificationApis(page);
  await openSettings(page, "&workspace=workspace-fixture");

  await expect(page.getByRole("tab", { name: "روش‌های دریافت" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("notification-tab-channels")).toBeVisible();
  await expect(page.getByTestId("notification-tab-devices")).toHaveCount(0);
  await expect(page.getByText("تأیید محصول", { exact: true })).toHaveCount(0);
  expect(state.postCount).toBe(0);

  await page.getByRole("tab", { name: "دستگاه‌ها" }).click();
  await expect(page).toHaveURL(/notificationTab=devices/);
  expect(new URL(page.url()).searchParams.get("notificationTab")).toBe("devices");
  expect(new URL(page.url()).searchParams.get("workspace")).toBe("workspace-fixture");
  await expect(page.getByTestId("notification-tab-devices")).toBeVisible();
  expect(state.postCount).toBe(0);

  await page.goBack();
  await expect(page).not.toHaveURL(/notificationTab=devices/);
  await expect(page.getByRole("tab", { name: "روش‌های دریافت" })).toHaveAttribute("aria-selected", "true");
  await page.goForward();
  await expect(page).toHaveURL(/notificationTab=devices/);
  await expect(page.getByRole("tab", { name: "دستگاه‌ها" })).toHaveAttribute("aria-selected", "true");

  await page.reload();
  await expect(page.getByRole("tab", { name: "دستگاه‌ها" })).toHaveAttribute("aria-selected", "true");
  expect(new URL(page.url()).searchParams.get("notificationTab")).toBe("devices");
  expect(state.postCount).toBe(0);
});

test("invalid notificationTab falls back to channels without losing workspace", async ({ page }) => {
  await mockNotificationApis(page);
  await openSettings(page, "&notificationTab=unknown&workspace=team-42");
  await expect(page.getByRole("tab", { name: "روش‌های دریافت" })).toHaveAttribute("aria-selected", "true");
  await expect(page).not.toHaveURL(/notificationTab=unknown/);
  expect(new URL(page.url()).searchParams.has("notificationTab")).toBe(false);
  expect(new URL(page.url()).searchParams.get("workspace")).toBe("team-42");
});

test("delivery rows explain email and push state and manage devices without posting settings", async ({ page }) => {
  const state = await mockNotificationApis(page, { verifiedEmail: false });
  await openSettings(page, "&workspace=team-42");

  await expect(page.getByText("برای دریافت اعلان ایمیلی، اول ایمیل حسابت را تأیید کن.")).toBeVisible();
  const verifyLink = page.getByRole("link", { name: "رفتن به تأیید ایمیل حساب" });
  await expect(verifyLink).toHaveAttribute("href", /view=account/);
  await expect(verifyLink).toHaveAttribute("href", /workspace=team-42/);
  await expect(page.getByText("اعلان پیامکی فعلاً ارائه نمی‌شود.")).toBeVisible();

  await page.getByRole("button", { name: "مدیریت دستگاه‌ها" }).click();
  await expect(page.getByRole("tab", { name: "دستگاه‌ها" })).toHaveAttribute("aria-selected", "true");
  expect(state.postCount).toBe(0);
});

test("topics start fully collapsed and content details expose all 18 searchable events only on request", async ({ page }) => {
  const state = await mockNotificationApis(page);
  await openSettings(page, "&notificationTab=topics");

  const topicButtons = page.locator('[aria-controls^="notification-category-body-"]');
  await expect(topicButtons).toHaveCount(6);
  const topicCount = await topicButtons.count();
  for (let index = 0; index < topicCount; index += 1) {
    await expect(topicButtons.nth(index)).toHaveAttribute("aria-expanded", "false");
  }
  await expect(page.getByText("تأیید محصول", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: /بررسی و انتشار محتوا/ }).click();
  await expect(page.getByText("تنظیم کلی این موضوع")).toBeVisible();
  await expect(page.getByText("تأیید محصول", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: /تنظیم جزئیات رویدادها/ }).click();
  await expect(page.getByText("تأیید محصول", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("ارسال مجدد همراهی", { exact: true }).first()).toBeVisible();

  await expect(page.getByRole("button", { name: "محصول (۶)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "نیاز (۶)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "کمپین (۶)" })).toBeVisible();

  await page.getByRole("button", { name: "محصول (۶)" }).click();
  await expect(page.getByText("تأیید نیاز", { exact: true })).toHaveCount(0);
  await page.getByPlaceholder("جست‌وجوی رویداد").fill("رد محصول");
  await expect(page.getByText("رد محصول", { exact: true }).first()).toBeVisible();

  const eventSelect = page.getByLabel("رد محصول، ایمیل").first();
  await eventSelect.selectOption("off");
  await expect(page.getByText("ذخیره شد")).toBeVisible();
  expect(state.settings.events["content.product.review.rejected"]?.email).toBe("off");

  await page.getByRole("tab", { name: "روش‌های دریافت" }).click();
  await page.getByRole("tab", { name: "موضوع‌ها" }).click();
  await page.getByRole("button", { name: /بررسی و انتشار محتوا/ }).click();
  await page.getByRole("button", { name: /تنظیم جزئیات رویدادها/ }).click();
  await expect(page.getByLabel("رد محصول، ایمیل").first()).toHaveValue("off");

  await page.reload();
  await page.getByRole("button", { name: /بررسی و انتشار محتوا/ }).click();
  await page.getByRole("button", { name: /تنظیم جزئیات رویدادها/ }).click();
  await expect(page.getByLabel("رد محصول، ایمیل").first()).toHaveValue("off");
});

test("effective event state reports a disabled global channel even when event override is on", async ({ page }) => {
  const settings = makeSettings();
  settings.channels.push = false;
  settings.events["content.product.published"] = { push: "on" };
  await mockNotificationApis(page, { initialSettings: settings });
  await openSettings(page, "&notificationTab=topics");

  await page.getByRole("button", { name: /بررسی و انتشار محتوا/ }).click();
  await page.getByRole("button", { name: /تنظیم جزئیات رویدادها/ }).click();
  const pushSelect = page.getByLabel("انتشار محصول، اعلان دستگاه").first();
  await expect(pushSelect).toHaveValue("on");
  const cell = pushSelect.locator("..");
  await expect(cell).toContainText("موثر: خاموش");
  await expect(cell).toContainText("کانال عمومی");
});

test("quiet hours progressively disclose valid drafts and privacy choice persists", async ({ page }) => {
  const state = await mockNotificationApis(page);
  await openSettings(page, "&notificationTab=privacy");

  await expect(page.getByText(/از 22:00 تا 08:00 روز بعد، به‌وقت تهران/)).toBeVisible();
  await expect(page.getByLabel("شروع")).toHaveCount(0);

  await page.getByRole("switch", { name: "فعال‌کردن ساعت‌های سکوت" }).click();
  await expect(page.getByLabel("شروع")).toBeVisible();
  await expect(page.getByLabel("منطقه زمانی")).toHaveValue("Asia/Tehran");

  const timezone = page.getByLabel("منطقه زمانی");
  await timezone.fill("Not/A_Real_Zone");
  await timezone.blur();
  await expect(page.getByText(/منطقه زمانی معتبر/)).toBeVisible();
  const postsAfterInvalid = state.postCount;

  await timezone.fill("Europe/Berlin");
  await timezone.blur();
  await expect(page.getByText("ذخیره شد")).toBeVisible();
  expect(state.postCount).toBe(postsAfterInvalid + 1);
  expect(state.settings.quietHours.timezone).toBe("Europe/Berlin");

  const titlePrivacy = page.getByRole("radio", { name: /نمایش عنوانِ مجاز/ });
  await titlePrivacy.click();
  await expect(titlePrivacy).toHaveAttribute("aria-checked", "true");
  expect(state.settings.pushDetailMode).toBe("title");

  await page.getByRole("tab", { name: "روش‌های دریافت" }).click();
  await page.getByRole("tab", { name: "زمان و حریم خصوصی" }).click();
  await expect(page.getByRole("radio", { name: /نمایش عنوانِ مجاز/ })).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(page.getByRole("radio", { name: /نمایش عنوانِ مجاز/ })).toHaveAttribute("aria-checked", "true");
});

test("network failure rolls back and a 409 conflict adopts the newest server snapshot", async ({ page }) => {
  let attempt = 0;
  const state = await mockNotificationApis(page, {
    onPost: async (route, mockState) => {
      attempt += 1;
      if (attempt === 1) {
        await route.abort("failed");
        return;
      }
      mockState.settings.channels.in_app = false;
      mockState.settings.channels.email = false;
      mockState.etag = 7;
      await route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({
          code: "PREFERENCE_CONFLICT",
          settings: mockState.settings,
          etag: mockState.etag,
          message: "آخرین تنظیمات حساب را آوردیم.",
        }),
      });
    },
  });
  await openSettings(page);

  const inApp = page.getByRole("switch", { name: "دریافت اعلان از داخل رواج" });
  const email = page.getByRole("switch", { name: "دریافت اعلان از ایمیل" });
  await inApp.click();
  await expect(page.getByTestId("notification-settings-panel").getByRole("alert")).toContainText(/اتصال با سرور برقرار نشد/);
  await expect(inApp).toHaveAttribute("aria-checked", "true");

  await inApp.click();
  await expect(page.getByText("آخرین تنظیمات حساب را آوردیم.")).toBeVisible();
  await expect(inApp).toHaveAttribute("aria-checked", "false");
  await expect(email).toHaveAttribute("aria-checked", "false");
  expect(state.etag).toBe(7);
});

test("devices render no false empty state while loading and support empty or active server lists", async ({ page }) => {
  const state = await mockNotificationApis(page, { deviceMode: "empty" });
  await openSettings(page, "&notificationTab=devices");
  await expect(page.getByTestId("devices-empty-state")).toBeVisible();
  await expect(page.getByText(/۰ از ۶/)).toBeVisible();

  state.deviceMode = "active";
  await page.getByRole("button", { name: "به‌روزرسانی" }).click();
  await expect(page.getByTestId("devices-list")).toBeVisible();
  await expect(page.getByText("این دستگاه", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "ارسال آزمایشی" })).toBeVisible();
  await expect(page.getByRole("button", { name: "قطع اعلان" })).toBeVisible();
});

test("notification settings have no document overflow across target widths and 200 percent zoom", async ({ page }) => {
  await mockNotificationApis(page);
  const failures = collectConsoleFailures(page);
  await openSettings(page);

  for (const viewport of [
    { width: 320, height: 720 },
    { width: 375, height: 812 },
    { width: 390, height: 844 },
    { width: 768, height: 900 },
    { width: 1024, height: 900 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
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
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.addStyleTag({ content: "html { zoom: 2; }" });
  const zoomOverflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(zoomOverflow.scrollWidth).toBeLessThanOrEqual(zoomOverflow.clientWidth + 1);
  expect(failures).toEqual([]);
});

for (const viewport of [
  { key: "mobile", width: 390, height: 844 },
  { key: "desktop", width: 1440, height: 1000 },
]) {
  test("capture redesigned notification settings states on " + viewport.key, async ({ page }) => {
    const state = await mockNotificationApis(page, { deviceMode: "empty" });
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await openSettings(page, "&workspace=workspace-fixture");

    await page.screenshot({
      path: "test-results/notification-settings-" + viewport.key + "-channels.png",
      fullPage: true,
    });

    await page.getByRole("tab", { name: "دستگاه‌ها" }).click();
    await expect(page.getByTestId("devices-empty-state")).toBeVisible();
    await page.screenshot({
      path: "test-results/notification-settings-" + viewport.key + "-devices-empty.png",
      fullPage: true,
    });

    state.deviceMode = "active";
    await page.getByRole("button", { name: "به‌روزرسانی" }).click();
    await expect(page.getByTestId("devices-list")).toBeVisible();
    await page.screenshot({
      path: "test-results/notification-settings-" + viewport.key + "-devices-active.png",
      fullPage: true,
    });

    await page.getByRole("tab", { name: "موضوع‌ها" }).click();
    await page.screenshot({
      path: "test-results/notification-settings-" + viewport.key + "-topics-closed.png",
      fullPage: true,
    });

    await page.getByRole("button", { name: /بررسی و انتشار محتوا/ }).click();
    await page.getByRole("button", { name: /تنظیم جزئیات رویدادها/ }).click();
    await page.screenshot({
      path: "test-results/notification-settings-" + viewport.key + "-topics-details.png",
      fullPage: true,
    });

    await page.getByRole("tab", { name: "زمان و حریم خصوصی" }).click();
    await page.screenshot({
      path: "test-results/notification-settings-" + viewport.key + "-privacy.png",
      fullPage: true,
    });
  });
}

test("long notification detail scrolls on mobile and keeps close visible", async ({ page }) => {
  await mockGlobalApis(page);
  const lastLine = "پایان متن اعلان آزمایشی";
  const notification = {
    id: "long-notification-fixture", type: "content.product.review.rejected",
    actorName: null, title: "بررسی محصول آزمایشی به تأیید نرسید",
    body: Array.from({ length: 24 }, (_, index) => "بند " + (index + 1) + " — توضیحات طولانی برای بررسی امکان پیمایش اعلان در صفحه کوچک.").join("\n\n") + "\n\n" + lastLine,
    entityType: "product", entitySlug: "fixture", discussionId: null,
    targetHref: "/me?view=products", read: true, createdAt: "2026-11-25T08:00:00.000Z",
  };
  await page.route(/\/api\/me\/notifications(?:\?.*)?$/, (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ notifications: [notification], unread: 0, loggedIn: true }),
  }));
  for (const viewport of [{ width: 360, height: 640 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/e2e-fixtures/notification-settings?panel=inbox");
    await page.getByRole("button", { name: /بررسی محصول آزمایشی به تأیید نرسید/ }).click();
    const dialog = page.getByRole("dialog", { name: notification.title });
    const scroll = dialog.getByTestId("notification-detail-scroll");
    const close = dialog.getByRole("button", { name: "بستن جزئیات اعلان" });
    await expect(dialog).toBeVisible();
    await expect(close).toBeInViewport();
    const dimensions = await scroll.evaluate((el) => ({ height: el.clientHeight, scrollHeight: el.scrollHeight }));
    expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.height);
    await scroll.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect(dialog.getByRole("link", { name: "رفتن به بخش مرتبط" })).toBeInViewport();
    await expect(close).toBeInViewport();
    await close.click();
    await expect(dialog).toHaveCount(0);
  }
});
