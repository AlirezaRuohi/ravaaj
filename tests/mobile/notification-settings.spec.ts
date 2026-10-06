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

type TestSettings = {
  version: number;
  channels: { in_app: boolean; email: boolean; push: boolean; sms: boolean };
  categories: Record<string, Record<string, string>>;
  events: Record<string, Record<string, string>>;
  quietHours: {
    enabled: boolean;
    start: string;
    end: string;
    timezone: string;
    channels: { email: boolean; push: boolean };
  };
  pushDetailMode: "private" | "title";
};

const baseSettings: TestSettings = {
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
};

const defaultsOn = { in_app: true, email: true, push: true };
const defaultsInApp = { in_app: true, email: false, push: false };

function event(type: string, label: string, defaultChannels = defaultsOn) {
  return { type, label, defaultChannels };
}

const contentReviewEvents = [
  event("content.product.review.approved", "تأیید محصول"),
  event("content.product.published", "انتشار محصول"),
  event("content.product.review.needs_changes", "اصلاح محصول"),
  event("content.product.review.rejected", "رد محصول"),
  event("content.product.submitted", "ارسال محصول برای بررسی", defaultsInApp),
  event("content.product.resubmitted", "ارسال مجدد محصول", defaultsInApp),
  event("content.need.review.approved", "تأیید نیاز"),
  event("content.need.published", "انتشار نیاز"),
  event("content.need.review.needs_changes", "اصلاح نیاز"),
  event("content.need.review.rejected", "رد نیاز"),
  event("content.need.submitted", "ارسال نیاز برای بررسی", defaultsInApp),
  event("content.need.resubmitted", "ارسال مجدد نیاز", defaultsInApp),
  event("content.campaign.review.approved", "تأیید همراهی"),
  event("content.campaign.published", "انتشار همراهی"),
  event("content.campaign.review.needs_changes", "اصلاح همراهی"),
  event("content.campaign.review.rejected", "رد همراهی"),
  event("content.campaign.submitted", "ارسال همراهی برای بررسی", defaultsInApp),
  event("content.campaign.resubmitted", "ارسال مجدد همراهی", defaultsInApp),
];

const catalog = [
  { key: "content_review", events: contentReviewEvents },
  {
    key: "payments_rewards",
    events: [
      event("payment.succeeded", "پرداخت موفق"),
      event("payment.refunded", "بازپرداخت"),
      event("payment.action_required", "پرداخت نیازمند اقدام"),
      event("reward.ready", "پاداش آماده"),
      event("reward.shipped", "پاداش ارسال شد"),
    ],
  },
  { key: "support", events: [event("support.reply", "پاسخ پشتیبانی")] },
  {
    key: "subscription_access",
    events: [
      event("identity.access.changed", "تغییر دسترسی هویت"),
      event("subscription.plus.started", "شروع پلاس"),
      event("subscription.plus.ending_soon", "پایان نزدیک پلاس"),
      event("subscription.plus.ended", "پایان پلاس"),
    ],
  },
  { key: "account_security", events: [event("account.security.changed", "تغییر امنیت حساب")] },
  {
    key: "activity_digest",
    events: [event("activity.weekly_digest", "جمع‌بندی هفتگی", { in_app: false, email: true, push: false })],
  },
];

const adminCatalog = [
  {
    key: "admin_operations",
    events: [
      event("admin.user.registered", "ثبت‌نام کاربر"),
      event("admin.support.needs_attention", "پشتیبانی نیازمند رسیدگی"),
      event("admin.finance.review_required", "عملیات مالی نیازمند بررسی", { in_app: true, email: true, push: false }),
    ],
  },
];

type MockOptions = {
  verifiedEmail?: boolean;
  deviceState?: "empty" | "active";
  scope?: "user" | "admin";
  onPost?: (route: Route, state: { settings: TestSettings; etag: number }) => Promise<void> | void;
};

function copySettings() {
  return JSON.parse(JSON.stringify(baseSettings)) as TestSettings;
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function applyPatch(settings: TestSettings, patch: Record<string, unknown>) {
  if (patch.channels) {
    settings.channels = { ...settings.channels, ...object(patch.channels) } as TestSettings["channels"];
  }
  if (patch.categories) {
    for (const [category, value] of Object.entries(object(patch.categories))) {
      settings.categories[category] = {
        ...(settings.categories[category] ?? {}),
        ...object(value),
      } as Record<string, string>;
    }
  }
  if (patch.events) {
    for (const [eventType, value] of Object.entries(object(patch.events))) {
      settings.events[eventType] = {
        ...(settings.events[eventType] ?? {}),
        ...object(value),
      } as Record<string, string>;
    }
  }
  if (patch.quietHours) settings.quietHours = JSON.parse(JSON.stringify(patch.quietHours)) as TestSettings["quietHours"];
  if (patch.pushDetailMode === "private" || patch.pushDetailMode === "title") settings.pushDetailMode = patch.pushDetailMode;
}

async function mockShellApis(page: Page) {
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

async function mockAccountApis(page: Page) {
  await mockShellApis(page);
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

async function mockNotificationApis(page: Page, options: MockOptions = {}) {
  await mockShellApis(page);

  const settings = copySettings();
  let etag = 1;
  const verifiedEmail = options.verifiedEmail !== false;
  const deviceState = options.deviceState ?? "empty";
  const scope = options.scope ?? "user";
  const settingsEndpoint = scope === "admin"
    ? /\/api\/admin\/notification-settings$/
    : /\/api\/me\/notification-settings$/;
  const pushEndpoint = scope === "admin"
    ? /\/api\/admin\/push-subscriptions(?:\?.*)?$/
    : /\/api\/me\/push-subscriptions(?:\?.*)?$/;

  const devices = deviceState === "active"
    ? [{
        id: "device-fixture-1",
        deviceName: "Windows · Chrome",
        status: "active",
        generation: 1,
        lastSeenAt: "2026-10-06T18:30:00.000Z",
        revokedAt: null,
        createdAt: "2026-10-01T08:00:00.000Z",
        current: true,
      }]
    : [];

  await page.route(pushEndpoint, (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      configured: true,
      publicKey: "BMockPublicKeyForE2EOnly",
      maxDevices: 5,
      devices,
    }),
  }));

  await page.route(settingsEndpoint, async (route) => {
    if (route.request().method() === "POST") {
      const state = { settings, etag };
      if (options.onPost) return void await options.onPost(route, state);
      const body = route.request().postDataJSON() as { patch?: Record<string, unknown> };
      applyPatch(settings, body.patch ?? {});
      etag += 1;
      return void await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, settings, etag, message: "تنظیمات اعلان ذخیره شد." }),
      });
    }

    return void await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        settings,
        etag,
        catalog: scope === "admin" ? adminCatalog : catalog,
        capabilities: {
          verifiedEmail: scope === "admin" ? true : verifiedEmail,
          email: scope === "admin" ? "admin@example.com" : verifiedEmail ? "fixture.long.email.address@example.com" : null,
          activePushDevices: devices.length,
          pushServerConfigured: true,
          smsAvailable: false,
        },
      }),
    });
  });

  return {
    get settings() { return settings; },
    get etag() { return etag; },
  };
}

function collectConsoleFailures(page: Page) {
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(message.text());
  });
  return failures;
}

async function openFixture(page: Page, query = "") {
  await page.goto(`/e2e-fixtures/notification-settings?panel=notifications&view=notification-settings${query ? `&${query}` : ""}`);
  await expect(page.getByTestId("notification-settings-panel")).toBeVisible();
}

async function selectNotificationTab(page: Page, label: string) {
  const panel = page.getByTestId("notification-settings-panel");
  await panel.getByRole("tab", { name: label, exact: true }).click();
}

test("account still owns only profile, security and activity", async ({ page }) => {
  await mockAccountApis(page);
  await page.addInitScript(() => localStorage.setItem("rawag-dashboard-account-settings-tab", "notifications"));
  const failures = collectConsoleFailures(page);

  await page.goto("/e2e-fixtures/notification-settings?panel=account&view=account");
  const accountPanel = page.getByTestId("notification-settings-fixture");
  const tabs = accountPanel.getByRole("tab");
  await expect(tabs).toHaveCount(3);
  await expect(accountPanel.getByRole("tab", { name: /پروفایل و نشانی/ })).toHaveAttribute("aria-selected", "true");
  await expect(accountPanel.getByRole("tab", { name: /اعلان/ })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("rawag-dashboard-account-settings-tab"))).toBe("profile");
  expect(failures).toEqual([]);
});

test("fresh entry shows only channels and tab URL state preserves workspace through refresh and Back/Forward", async ({ page }) => {
  await mockNotificationApis(page);
  await openFixture(page, "workspace=workspace-fixture");

  await expect(page.getByTestId("notification-tab-channels")).toBeVisible();
  await expect(page.getByTestId("notification-tab-devices")).toHaveCount(0);
  await expect(page.getByTestId("notification-tab-topics")).toHaveCount(0);
  await expect(page.getByTestId("notification-tab-privacy")).toHaveCount(0);
  expect(new URL(page.url()).searchParams.get("notificationTab")).toBeNull();

  await selectNotificationTab(page, "موضوع‌ها");
  await expect(page).toHaveURL(/notificationTab=topics/);
  expect(new URL(page.url()).searchParams.get("workspace")).toBe("workspace-fixture");
  await expect(page.getByTestId("notification-tab-topics")).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("notification-tab-topics")).toBeVisible();

  await selectNotificationTab(page, "زمان و حریم خصوصی");
  await expect(page).toHaveURL(/notificationTab=privacy/);
  await page.goBack();
  await expect(page.getByTestId("notification-tab-topics")).toBeVisible();
  await page.goForward();
  await expect(page.getByTestId("notification-tab-privacy")).toBeVisible();

  await page.goto("/e2e-fixtures/notification-settings?panel=notifications&view=notification-settings&workspace=workspace-fixture&notificationTab=bad-value");
  await expect(page.getByTestId("notification-tab-channels")).toBeVisible();
  expect(new URL(page.url()).searchParams.get("workspace")).toBe("workspace-fixture");
  expect(new URL(page.url()).searchParams.get("notificationTab")).toBeNull();
});

test("RTL tab keyboard navigation uses roving tabindex and keeps the active mobile tab visible", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockNotificationApis(page);
  await openFixture(page);

  const channels = page.getByRole("tab", { name: "روش‌های دریافت", exact: true });
  await channels.focus();
  await page.keyboard.press("ArrowLeft");
  const devices = page.getByRole("tab", { name: "دستگاه‌ها", exact: true });
  await expect(devices).toBeFocused();
  await expect(devices).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("End");
  const privacy = page.getByRole("tab", { name: "زمان و حریم خصوصی", exact: true });
  await expect(privacy).toBeFocused();
  const box = await privacy.boundingBox();
  expect(box).not.toBeNull();
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(391);
});

test("switching tabs alone never sends a settings patch", async ({ page }) => {
  let postCount = 0;
  await mockNotificationApis(page, {
    onPost: async (route) => {
      postCount += 1;
      await route.fulfill({ status: 500, body: "{}" });
    },
  });
  await openFixture(page);
  for (const label of ["دستگاه‌ها", "موضوع‌ها", "زمان و حریم خصوصی", "روش‌های دریافت"]) {
    await selectNotificationTab(page, label);
  }
  expect(postCount).toBe(0);
});

test("channel changes persist across tab switches and refresh; push action opens devices", async ({ page }) => {
  const mock = await mockNotificationApis(page);
  await openFixture(page);

  const email = page.getByRole("switch", { name: "دریافت اعلان از ایمیل" });
  await expect(email).toHaveAttribute("aria-checked", "true");
  await email.click();
  await expect(page.getByText("ذخیره شد", { exact: true })).toBeVisible();
  expect(mock.settings.channels.email).toBe(false);

  await page.getByRole("button", { name: "مدیریت دستگاه‌ها" }).click();
  await expect(page.getByTestId("notification-tab-devices")).toBeVisible();

  await selectNotificationTab(page, "روش‌های دریافت");
  await expect(email).toHaveAttribute("aria-checked", "false");
  await page.reload();
  await expect(page.getByRole("switch", { name: "دریافت اعلان از ایمیل" })).toHaveAttribute("aria-checked", "false");
});

test("unverified email is clearly disabled and links back to account profile with workspace", async ({ page }) => {
  await mockNotificationApis(page, { verifiedEmail: false });
  await openFixture(page, "workspace=workspace-fixture");

  const email = page.getByRole("switch", { name: "دریافت اعلان از ایمیل" });
  await expect(email).toBeDisabled();
  await expect(page.getByText("این روش تا تأیید ایمیل حساب غیرفعال است.")).toBeVisible();
  const link = page.getByRole("link", { name: "رفتن به تأیید ایمیل حساب" });
  await expect(link).toHaveAttribute("href", /view=account/);
  await expect(link).toHaveAttribute("href", /accountTab=profile/);
  await expect(link).toHaveAttribute("href", /workspace=workspace-fixture/);
});

test("topics start fully collapsed and content details expose all 18 events only on demand", async ({ page }) => {
  await mockNotificationApis(page);
  await openFixture(page, "notificationTab=topics");

  const topicButtons = page.locator('button[aria-controls^="notification-topic-"]:not([aria-controls*="details"])');
  await expect(topicButtons).toHaveCount(6);
  for (let index = 0; index < await topicButtons.count(); index += 1) {
    await expect(topicButtons.nth(index)).toHaveAttribute("aria-expanded", "false");
  }
  await expect(page.getByText("تأیید محصول", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: /بررسی و انتشار محتوا/ }).click();
  await expect(page.getByText("تنظیم کلی این موضوع", { exact: true })).toBeVisible();
  await expect(page.getByText("تأیید محصول", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: /تنظیم جزئیات رویدادها (۱۸)/ }).click();
  await expect(page.getByTestId("notification-event-row")).toHaveCount(18);
  await expect(page.getByRole("button", { name: "محصول · ۶" })).toBeVisible();
  await expect(page.getByRole("button", { name: "نیاز · ۶" })).toBeVisible();
  await expect(page.getByRole("button", { name: "کمپین · ۶" })).toBeVisible();

  await page.getByRole("button", { name: "محصول · ۶" }).click();
  await expect(page.getByTestId("notification-event-row")).toHaveCount(6);
  await page.getByPlaceholder("جست‌وجوی رویداد").fill("انتشار");
  await expect(page.getByTestId("notification-event-row")).toHaveCount(1);
  await page.getByPlaceholder("جست‌وجوی رویداد").fill("عبارت بدون نتیجه");
  await expect(page.getByText(/رویدادی با این جست‌وجو و فیلتر پیدا نشد/)).toBeVisible();
  await page.getByRole("button", { name: "پاک‌کردن جست‌وجو و فیلتر" }).click();
  await expect(page.getByTestId("notification-event-row")).toHaveCount(18);
});

test("topic and event overrides remain three-state and effective state respects the global channel", async ({ page }) => {
  const mock = await mockNotificationApis(page);
  await openFixture(page, "notificationTab=topics");

  await page.getByRole("button", { name: /بررسی و انتشار محتوا/ }).click();
  const categoryPush = page.getByRole("combobox", { name: "بررسی و انتشار محتوا، اعلان دستگاه" });
  await expect(categoryPush).toHaveValue("inherit");
  await categoryPush.selectOption("on");
  await expect(page.getByText("ذخیره شد", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: /تنظیم جزئیات رویدادها (۱۸)/ }).click();
  const eventPush = page.getByRole("combobox", { name: "تأیید محصول، اعلان دستگاه" });
  await expect(eventPush).toHaveValue("inherit");
  await eventPush.selectOption("on");
  await expect(page.getByText("موثر: خاموش؛ روش دریافت عمومی خاموش است.").first()).toBeVisible();
  expect(mock.settings.events["content.product.review.approved"]?.push).toBe("on");

  await selectNotificationTab(page, "روش‌های دریافت");
  await selectNotificationTab(page, "موضوع‌ها");
  await page.getByRole("button", { name: /بررسی و انتشار محتوا/ }).click();
  await page.getByRole("button", { name: /تنظیم جزئیات رویدادها (۱۸)/ }).click();
  await expect(page.getByRole("combobox", { name: "تأیید محصول، اعلان دستگاه" })).toHaveValue("on");
});

test("quiet hours stay compact while off, validate drafts, and persist when enabled", async ({ page }) => {
  let postCount = 0;
  const mock = await mockNotificationApis(page, {
    onPost: async (route, state) => {
      postCount += 1;
      const body = route.request().postDataJSON() as { patch?: Record<string, unknown> };
      applyPatch(state.settings, body.patch ?? {});
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, settings: state.settings, etag: state.etag + postCount, message: "ذخیره شد." }),
      });
    },
  });
  await openFixture(page, "notificationTab=privacy");

  await expect(page.getByText("از ۲۲:۰۰ تا ۰۸:۰۰ روز بعد، به‌وقت تهران")).toBeVisible();
  await expect(page.getByLabel("منطقه زمانی")).toHaveCount(0);

  await page.getByRole("switch", { name: "فعال‌کردن ساعت‌های سکوت" }).click();
  await expect(page.getByLabel("منطقه زمانی")).toBeVisible();

  const timezone = page.getByLabel("منطقه زمانی");
  await timezone.fill("Not/A_Real_Zone");
  await timezone.blur();
  await expect(page.getByText(/منطقه زمانی معتبر/)).toBeVisible();
  const postsAfterInvalid = postCount;

  await timezone.fill("Asia/Tehran");
  await timezone.blur();
  await expect.poll(() => postCount).toBeGreaterThan(postsAfterInvalid);
  expect(mock.settings.quietHours.timezone).toBe("Asia/Tehran");
});

test("privacy radio cards save only the supported private/title modes", async ({ page }) => {
  const mock = await mockNotificationApis(page);
  await openFixture(page, "notificationTab=privacy");

  const titleMode = page.getByRole("radio", { name: /نمایش عنوانِ مجاز/ });
  await titleMode.check();
  await expect(page.getByText("ذخیره شد", { exact: true })).toBeVisible();
  expect(mock.settings.pushDetailMode).toBe("title");
  await page.reload();
  await expect(page.getByRole("radio", { name: /نمایش عنوانِ مجاز/ })).toBeChecked();
  await expect(page.getByText("نمونه: انتشار محصول تأیید شد.")).toBeVisible();
});

test("network failure rolls back and 409 conflict adopts the newest server snapshot", async ({ page }) => {
  let postCount = 0;
  await mockNotificationApis(page, {
    onPost: async (route) => {
      postCount += 1;
      if (postCount === 1) {
        await route.abort("failed");
        return;
      }
      const conflictSettings = copySettings();
      conflictSettings.channels.in_app = false;
      conflictSettings.channels.email = false;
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
    },
  });
  await openFixture(page);

  const inApp = page.getByRole("switch", { name: "دریافت اعلان از داخل رواج" });
  const email = page.getByRole("switch", { name: "دریافت اعلان از ایمیل" });
  await inApp.click();
  await expect(page.getByTestId("notification-settings-panel").getByRole("alert")).toContainText(/اتصال|وضعیت قبلی/);
  await expect(inApp).toHaveAttribute("aria-checked", "true");

  await inApp.click();
  await expect(page.getByText("آخرین تنظیمات حساب را آوردیم.")).toBeVisible();
  await expect(inApp).toHaveAttribute("aria-checked", "false");
  await expect(email).toHaveAttribute("aria-checked", "false");
});

test("device manager covers empty and active account-scoped device states", async ({ page }) => {
  await mockNotificationApis(page, { deviceState: "empty" });
  await openFixture(page, "notificationTab=devices");
  await expect(page.getByText("هنوز دستگاه فعالی به این حساب وصل نیست.")).toBeVisible();

  await page.unrouteAll({ behavior: "ignoreErrors" });
  await mockNotificationApis(page, { deviceState: "active" });
  await page.reload();
  await expect(page.getByText("Windows · Chrome", { exact: true })).toBeVisible();
  await expect(page.getByText("این دستگاه", { exact: true }).last()).toBeVisible();
  await expect(page.getByRole("button", { name: "ارسال آزمایشی" })).toBeVisible();
  await expect(page.getByRole("button", { name: "قطع اعلان" })).toBeVisible();
});

test("blocked browser permission is explained without requesting permission automatically", async ({ page, context }) => {
  const session = await context.newCDPSession(page);
  await session.send("Browser.setPermission", {
    permission: { name: "notifications" },
    setting: "denied",
    origin: "http://127.0.0.1:3005",
  });
  await mockNotificationApis(page, { deviceState: "empty" });
  await openFixture(page, "notificationTab=devices");
  await expect(page.getByText("اجازه اعلان مسدود است")).toBeVisible();
  await expect(page.getByRole("button", { name: "فعال‌کردن اعلان" })).toHaveCount(0);
});

test("admin scope keeps its independent settings endpoint", async ({ page }) => {
  let adminGets = 0;
  await mockShellApis(page);
  await page.route(/\/api\/admin\/notification-settings$/, async (route) => {
    adminGets += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        settings: copySettings(),
        etag: 1,
        catalog: adminCatalog,
        capabilities: {
          verifiedEmail: true,
          email: "admin@example.com",
          activePushDevices: 0,
          pushServerConfigured: true,
          smsAvailable: false,
        },
      }),
    });
  });
  await page.goto("/e2e-fixtures/notification-settings?panel=admin&notificationTab=topics");
  await expect(page.getByTestId("notification-settings-panel")).toBeVisible();
  await expect(page.getByRole("button", { name: /عملیات مدیریتی/ })).toBeVisible();
  expect(adminGets).toBeGreaterThan(0);
});

for (const viewport of [
  { width: 320, height: 720 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 768, height: 900 },
  { width: 1024, height: 900 },
  { width: 1440, height: 900 },
]) {
  test(`notification settings have no document overflow at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await mockNotificationApis(page);
    const failures = collectConsoleFailures(page);
    await openFixture(page);

    for (const tab of ["روش‌های دریافت", "دستگاه‌ها", "موضوع‌ها", "زمان و حریم خصوصی"]) {
      await selectNotificationTab(page, tab);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        bodyScrollWidth: document.body.scrollWidth,
        bodyClientWidth: document.body.clientWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
      expect(overflow.bodyScrollWidth).toBeLessThanOrEqual(overflow.bodyClientWidth + 1);
    }

    const controls = page.locator('[data-testid="notification-settings-panel"] button:visible, [data-testid="notification-settings-panel"] select:visible, [data-testid="notification-settings-panel"] input[type="time"]:visible, [data-testid="notification-settings-panel"] input[type="text"]:visible');
    const count = await controls.count();
    for (let index = 0; index < count; index += 1) {
      const box = await controls.nth(index).boundingBox();
      if (!box) continue;
      expect(box.height).toBeGreaterThanOrEqual(43);
    }
    expect(failures).toEqual([]);
  });
}

test("notification settings survive a 200 percent zoom equivalent without document overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockNotificationApis(page);
  await openFixture(page, "notificationTab=topics");
  await page.addStyleTag({ content: "html { zoom: 2; }" });
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 1);
});

for (const viewport of [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 1000 },
]) {
  test(`visual coverage for every notification tab on ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await mockNotificationApis(page);
    await openFixture(page);

    const shots = [
      ["روش‌های دریافت", "channels"],
      ["دستگاه‌ها", "devices-empty"],
      ["موضوع‌ها", "topics-closed"],
      ["زمان و حریم خصوصی", "privacy-private"],
    ] as const;

    for (const [label, slug] of shots) {
      await selectNotificationTab(page, label);
      await page.screenshot({
        path: `test-results/notification-settings-${viewport.name}-${slug}.png`,
        fullPage: true,
      });
    }

    await selectNotificationTab(page, "موضوع‌ها");
    await page.getByRole("button", { name: /بررسی و انتشار محتوا/ }).click();
    await page.getByRole("button", { name: /تنظیم جزئیات رویدادها (۱۸)/ }).click();
    await page.screenshot({
      path: `test-results/notification-settings-${viewport.name}-topics-details.png`,
      fullPage: true,
    });

    await selectNotificationTab(page, "زمان و حریم خصوصی");
    await page.getByRole("radio", { name: /نمایش عنوانِ مجاز/ }).check();
    await page.screenshot({
      path: `test-results/notification-settings-${viewport.name}-privacy-title.png`,
      fullPage: true,
    });
  });

  test(`visual active-device state on ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await mockNotificationApis(page, { deviceState: "active" });
    await openFixture(page, "notificationTab=devices");
    await page.screenshot({
      path: `test-results/notification-settings-${viewport.name}-devices-active.png`,
      fullPage: true,
    });
  });
}
