import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("dashboard exposes one notification center group with list and settings children", async () => {
  const shell = await read("components/dashboard/DashboardShell.tsx");
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");

  assert.match(shell, /label: "اعلان‌ها"[\s\S]*href: "\/me\?view=notifications"[\s\S]*badgeKey: "notifications"/);
  assert.match(shell, /label: "تنظیمات اعلان"[\s\S]*href: "\/me\?view=notification-settings"/);
  assert.match(dashboard, /\| "notifications"/);
  assert.match(dashboard, /\| "notification-settings"/);
  assert.match(dashboard, /case "notifications":[\s\S]*<NotificationsDashboardPanel/);
  assert.match(dashboard, /case "notification-settings":[\s\S]*<NotificationSettingsDashboardPanel/);
  assert.match(shell, /ravaj:notifications-changed/);
  assert.match(shell, /ravaj:notifications-sync/);
});

test("dashboard notification bell supports single and bulk read like the public header", async () => {
  const shell = await read("components/dashboard/DashboardShell.tsx");
  assert.match(shell, /const markNotificationRead = async/);
  assert.match(shell, /const markAllNotificationsRead = async/);
  assert.match(shell, /body: JSON\\.stringify\\(\\{ ids: \\[id\\] \\}\\)/);
  assert.match(shell, /body: JSON\\.stringify\\(\\{ all: true \\}\\)/);
  assert.match(shell, /result\\.ok !== true/);
  assert.match(shell, /onClick=\\{\\(\\) => void markNotificationRead\\(item\\.id\\)\\}/);
  assert.match(shell, /onClick=\\{\\(\\) => void markAllNotificationsRead\\(\\)\\}/);
  assert.match(shell, /ravaj:notifications-sync/);
  assert.match(shell, /ravaj:notifications-changed/);
  assert.match(shell, /مشاهده همه اعلان‌ها/);
});

test("notification center lists all notifications, opens detail modal and supports read actions", async () => {
  const panel = await read("app/(dashboard)/me/_components/NotificationCenterPanel.tsx");
  const route = await read("app/api/me/notifications/route.ts");
  const data = await read("lib/data/notifications.ts");

  assert.match(panel, /fetch\("\/api\/me\/notifications\?scope=all"/);
  assert.match(panel, /role="dialog"/);
  assert.match(panel, /aria-labelledby="notification-detail-title"/);
  assert.match(panel, /body: JSON\.stringify\(\{ ids: \[id\] \}\)/);
  assert.match(panel, /body: JSON\.stringify\(\{ all: true \}\)/);
  assert.match(panel, /خوانده شد/);
  assert.match(panel, /همه خوانده شد/);
  assert.match(route, /url\.searchParams\.get\("scope"\) !== "all"/);
  assert.match(route, /dbListNotifications\(userId, \{ unreadOnly \}\)/);
  assert.match(data, /const out: Record<string, number> = \{ notifications: rows\.length \}/);
});

test("notification settings use only the independent versioned server-backed settings panel", async () => {
  const shellPanel = await read("app/(dashboard)/me/_components/NotificationCenterPanel.tsx");
  const accountPanel = await read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const adminAccount = await read("app/admin/_components/AdminAccountClient.tsx");
  const settingsPanel = await read("components/notifications/NotificationSettingsV2Panel.tsx");

  assert.match(shellPanel, /<NotificationSettingsV2Panel \/>/);
  assert.doesNotMatch(accountPanel, /NotificationSettingsV2Panel/);
  assert.doesNotMatch(accountPanel, /account-settings-panel-notifications/);
  assert.match(adminAccount, /NotificationSettingsV2Panel scope="admin"/);
  assert.match(settingsPanel, /scope === "admin" \? "\/api\/admin\/notification-settings" : "\/api\/me\/notification-settings"/);
  assert.match(settingsPanel, /fetch\(endpoint,/);
  assert.match(settingsPanel, /method: "POST"/);
  assert.match(settingsPanel, /body: JSON\.stringify\(\{ etag: previous\.etag, patch \}\)/);
  assert.match(settingsPanel, /confirmedRef/);
  assert.match(settingsPanel, /inFlightRef/);
  assert.match(settingsPanel, /PREFERENCE_CONFLICT/);
  assert.match(settingsPanel, /applyAuthoritative\(\{ \.\.\.previous, settings: result\.settings, etag: result\.etag \}\)/);
  assert.match(settingsPanel, /title: "داخل رواج"/);
  assert.match(settingsPanel, /title: "ایمیل"/);
  assert.match(settingsPanel, /title: "اعلان روی دستگاه"/);
  assert.match(settingsPanel, /پیامک/);
  assert.match(settingsPanel, /role="switch"/);
  assert.match(settingsPanel, /پیروی از موضوع/);
  assert.match(settingsPanel, /notificationTab/);
  assert.match(settingsPanel, /role="tablist"/);
  assert.match(settingsPanel, /role="tab"/);
  assert.match(settingsPanel, /تنظیم جزئیات رویدادها/);
});

test("public header notification bell opens the inline popover and keeps the full center secondary", async () => {
  const header = await read("components/layout/Header.tsx");
  assert.match(header, /function toggleNotifications\(anchor: HTMLButtonElement\)/);
  assert.match(header, /setNotifOpen\(\(value\) => !value\)/);
  assert.doesNotMatch(header, /toggleNotifications[\s\S]{0,240}router\.push\("\/me\?view=notifications"\)/);
  assert.match(header, /id="ravaj-header-notifications"/);
  assert.match(header, /خوانده شد/);
  assert.match(header, /همه خوانده شد/);
  assert.match(header, /href="\/me\?view=notifications"/);
});


test("legacy account notification links are replaced with the independent settings route", async () => {
  const page = await read("app/(dashboard)/me/page.tsx");
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");
  const navigation = await read("lib/notifications/dashboard-settings-navigation.ts");

  assert.match(navigation, /params\.get\("view"\) === "account"/);
  assert.match(navigation, /params\.get\("accountTab"\) === "notifications"/);
  assert.match(navigation, /params\.set\("view", "notification-settings"\)/);
  assert.match(navigation, /params\.delete\("accountTab"\)/);
  assert.match(page, /normalizeLegacyNotificationSettingsParams/);
  assert.match(page, /redirect\(/);
  assert.match(dashboard, /normalizeLegacyNotificationSettingsParams/);
  assert.match(dashboard, /window\.history\.replaceState/);
});
