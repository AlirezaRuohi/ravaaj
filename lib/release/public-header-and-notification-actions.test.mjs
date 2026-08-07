import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

const publicHeaderFiles = [
  "app/contact/layout.tsx",
  "app/faq/layout.tsx",
  "app/guide/[slug]/layout.tsx",
  "app/guide/layout.tsx",
  "app/hamrahi/layout.tsx",
  "app/needs/layout.tsx",
  "app/page.tsx",
  "app/privacy/layout.tsx",
  "app/products/layout.tsx",
  "app/search/layout.tsx",
  "app/terms/layout.tsx",
  "app/weekly-discovery/layout.tsx",
];

test("public pages do not block their header on a browser auth probe", async () => {
  const publicHeader = await read("components/layout/PublicHeader.tsx");
  const clientHeader = await read("components/layout/Header.tsx");

  assert.match(publicHeader, /USER_SESSION_COOKIE/);
  assert.match(publicHeader, /if \(!cookieStore\.get\(USER_SESSION_COOKIE\)\?\.value\) return null/);
  assert.match(publicHeader, /Promise\.race\(\[sessionUser, timeout\]\)/);
  assert.match(publicHeader, /<RavajHeader initialUser=\{initialUser\} \/>/);
  assert.doesNotMatch(clientHeader, /در حال بررسی حساب/);
  assert.doesNotMatch(clientHeader, /aria-label="در حال بررسی وضعیت ورود"/);

  for (const file of publicHeaderFiles) {
    const source = await read(file);
    assert.match(source, /components\/layout\/PublicHeader/, `${file} must use PublicHeader`);
    assert.doesNotMatch(source, /components\/layout\/Header"/, `${file} must not use the client header directly`);
  }
});

test("signed-in mobile and tablet headers expose the real notification bell", async () => {
  const header = await read("components/layout/Header.tsx");

  assert.match(header, /function toggleNotifications\(anchor: HTMLButtonElement\)/);
  assert.match(header, /bellBtnRef\.current = anchor/);
  assert.match(header, /onClick=\{\(event\) => toggleNotifications\(event\.currentTarget\)\}/);
  assert.match(header, /sm:h-12 sm:w-12 lg:hidden/);
  assert.match(header, /\{unread\.toLocaleString\("fa-IR"\)\}/);
  assert.match(header, /<HeaderPopover open=\{notifOpen\} onClose=\{\(\) => setNotifOpen\(false\)\} anchorRef=\{bellBtnRef\} width=\{320\}>/);
  assert.match(header, /fetch\("\/api\/me\/notifications"/);
  assert.match(header, /setNotifOpen\(false\);[\s\S]*function toggleMenu/);
});

test("notification actions follow the newest unread notification", async () => {
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");
  const header = await read("components/layout/Header.tsx");
  const paymentRoute = await read("app/api/payments/route.ts");
  const adminOperations = await read("lib/admin/operations.ts");

  assert.match(dashboard, /\.sort\(\(a, b\) => new Date\(b\.createdAt\)\.getTime\(\) - new Date\(a\.createdAt\)\.getTime\(\)\)/);
  assert.match(dashboard, /const primaryNotification = notifs\[0\] \?\? null/);
  assert.match(dashboard, /notificationActionLabel\(primaryNotification\)/);
  assert.match(dashboard, /onClick=\{\(\) => void openNotif\(primaryNotification\)\}/);
  assert.match(dashboard, /body: JSON\.stringify\(\{ ids: \[n\.id\] \}\)/);
  assert.match(dashboard, /مشاهده تیکت پشتیبانی/);
  assert.match(dashboard, /مشاهده پرداخت‌ها و رسیدها/);
  assert.match(dashboard, /مشاهده کیف پول/);
  assert.doesNotMatch(dashboard, /مشاهده گفت‌وگوهای من/);
  assert.doesNotMatch(dashboard, /خواندنِ همه/);

  assert.match(header, /const primaryNotification = notifs\[0\] \?\? null/);
  assert.match(header, /href=\{notifHref\(primaryNotification\)\}/);
  assert.match(header, /markOneNotifRead\(primaryNotification\.id\)/);
  assert.match(header, /notificationActionLabel\(primaryNotification\)/);
  assert.doesNotMatch(header, /مشاهده گفت‌وگوهای من/);
  assert.doesNotMatch(header, /خواندن همه/);

  for (const source of [dashboard, header]) {
    assert.match(source, /dashboardPaymentNotificationHref/);
    assert.match(source, /\["\/payment\/success", "\/payment\/failed", "\/payment\/receipt"\]/);
    assert.match(source, /`\/me\?view=payments&payment=\$\{encodeURIComponent\(orderCode\)\}`/);
  }
  assert.match(paymentRoute, /targetHref: isWalletTopup \? "\/me\?view=wallet" : `\/me\?view=payments&payment=\$\{encodeURIComponent\(payment\.orderCode\)\}`/);
  assert.match(adminOperations, /`\/me\?view=payments&payment=\$\{encodeURIComponent\(transactionResult\.payment\.orderCode\)\}`/);
  assert.match(adminOperations, /`\/me\?view=payments&payment=\$\{encodeURIComponent\(outcome\.payment\.orderCode\)\}`/);
});
