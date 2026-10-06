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

test("notification settings use the versioned server-backed settings panel", async () => {
  const shellPanel = await read("app/(dashboard)/me/_components/NotificationCenterPanel.tsx");
  const settingsPanel = await read("components/notifications/NotificationSettingsV2Panel.tsx");

  assert.match(shellPanel, /<NotificationSettingsV2Panel \/>/);
  assert.match(settingsPanel, /scope === "admin" \? "\/api\/admin\/notification-settings" : "\/api\/me\/notification-settings"/);
  assert.match(settingsPanel, /fetch\(endpoint,/);
  assert.match(settingsPanel, /method: "POST"/);
  assert.match(settingsPanel, /body: JSON\.stringify\(\{ etag: previous\.etag, patch \}\)/);
  assert.match(settingsPanel, /title: "داخل رواج"/);
  assert.match(settingsPanel, /title: "ایمیل"/);
  assert.match(settingsPanel, /title: "اعلان دستگاه"/);
  assert.match(settingsPanel, /پیامک/);
  assert.match(settingsPanel, /role="switch"/);
  assert.match(settingsPanel, /پیروی از دسته/);
});

test("public header notification action routes to the canonical dashboard center", async () => {
  const header = await read("components/layout/Header.tsx");
  assert.match(header, /function toggleNotifications\(anchor: HTMLButtonElement\)/);
  assert.match(header, /router\.push\("\/me\?view=notifications"\)/);
});
