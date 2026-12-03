import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

const publicHeaderFiles = [
  "app/contact/layout.tsx",
  "app/faq/layout.tsx",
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

test("public pages keep their shared header cache-safe and resolve auth in the client", async () => {
  const publicHeader = await read("components/layout/PublicHeader.tsx");
  const clientHeader = await read("components/layout/Header.tsx");
  const hook = await read("lib/hooks/useHeaderUser.ts");
  const authHeaderRoute = await read("app/api/auth/header/route.ts");

  assert.match(publicHeader, /<RavajHeader \/>/);
  assert.doesNotMatch(publicHeader, /next\/headers|cookies\(|getCurrentUser|USER_SESSION_COOKIE/);
  assert.match(clientHeader, /useHeaderUser\(initialUser\)/);
  assert.match(clientHeader, /const authPending = userLoading && !user/);
  assert.match(hook, /fetch\("\/api\/auth\/header"/);
  assert.match(hook, /window\.localStorage\.getItem\(HEADER_USER_STORAGE_KEY\)/);
  assert.match(hook, /HEADER_USER_SNAPSHOT_TTL_MS = 24 \* 60 \* 60 \* 1000/);
  assert.match(hook, /name: string \| null/);
  assert.match(hook, /avatar: string \| null/);
  assert.match(hook, /plusBadge: boolean/);
  assert.doesNotMatch(hook, /email|phone|address|postalCode|credit/);
  assert.match(authHeaderRoute, /getSessionUserId\(\)/);
  assert.match(authHeaderRoute, /select:\s*\{\s*name: true,\s*avatar: true/);
  assert.match(authHeaderRoute, /resolvePersonalUserPlusBadge\(userId\)/);
  assert.doesNotMatch(clientHeader, /در حال بررسی حساب/);
  assert.doesNotMatch(clientHeader, /aria-label="در حال بررسی وضعیت ورود"/);

  for (const file of publicHeaderFiles) {
    const source = await read(file);
    assert.match(source, /components\/layout\/PublicHeader/, `${file} must use PublicHeader`);
    assert.doesNotMatch(source, /components\/layout\/Header"/, `${file} must not use the client header directly`);
  }

  const nestedGuideLayout = await read("app/guide/[slug]/layout.tsx");
  assert.doesNotMatch(
    nestedGuideLayout,
    /components\/layout\/(?:PublicHeader|Header)"/,
    "app/guide/[slug]/layout.tsx must inherit the shared header from app/guide/layout.tsx instead of rendering a duplicate header",
  );
});

test("signed-in mobile tablet and desktop headers share one unread notification bell", async () => {
  const header = await read("components/layout/Header.tsx");

  assert.match(header, /function NotificationBellButton\(\{ unread, open, onClick, variant \}: NotificationBellButtonProps\)/);
  assert.match(header, /data-unread-count=\{unread\}/);
  assert.match(header, /data-header-notification-badge/);
  assert.match(header, /right-0 top-0 h-5/);
  assert.doesNotMatch(header, /data-header-notification-badge[\s\S]{0,260}-right-1 -top-1/);
  assert.match(header, /min-\[1200px\]:hidden/);
  assert.match(header, /min-\[1200px\]:grid/);
  assert.match(header, /variant="compact"/);
  assert.match(header, /variant="desktop"/);
  assert.match(header, /unread=\{unread\}[\s\S]{0,120}variant="compact"/);
  assert.match(header, /unread=\{unread\}[\s\S]{0,120}variant="desktop"/);
  assert.match(header, /function toggleNotifications\(anchor: HTMLButtonElement\)/);
  assert.match(header, /bellBtnRef\.current = anchor/);
  assert.match(header, /setNotifOpen\(\(value\) => !value\)/);
  assert.doesNotMatch(header, /toggleNotifications[\s\S]{0,240}router\.push\("\/me\?view=notifications"\)/);
  assert.match(header, /aria-haspopup="dialog"/);
  assert.match(header, /aria-controls="ravaj-header-notifications"/);
  assert.match(header, /<HeaderPopover open=\{notifOpen\} onClose=\{\(\) => setNotifOpen\(false\)\} anchorRef=\{bellBtnRef\} width=\{360\}>/);
  assert.match(header, /id="ravaj-header-notifications" role="dialog"/);
  assert.match(header, /aria-label=\{\x60علامت‌گذاری «\$\{n\.title\}» به‌عنوان خوانده‌شده\x60\}/);
  assert.match(header, /aria-label="علامت‌گذاری همه اعلان‌ها به‌عنوان خوانده‌شده"/);
  assert.doesNotMatch(header, /همه اعلان‌ها را دیده‌ای|همه خوانده شد/);
  assert.match(header, /مشاهده همه اعلان‌ها/);
  assert.match(header, /mt-0\.5 text-\[11px\] font-bold text-\[#6B7280\]/);
  assert.match(header, /fetch\("\/api\/me\/notifications"/);
  assert.match(header, /loggedIn\?: boolean/);
  assert.match(header, /const showNotificationBell = isLoggedIn/);
  assert.match(header, /if \(authPending \|\| !isLoggedIn\) return/);
  assert.match(header, /startHeaderNotificationPolling\(\{/);
  assert.doesNotMatch(header, /if \(!isLoggedIn\) \{[\s\S]{0,260}setUnread\(0\)/);
  assert.match(header, /showNotificationBell \? \([\s\S]{0,180}variant="compact"/);
  assert.match(header, /showNotificationBell \? \([\s\S]{0,180}variant="desktop"/);
  const polling = await read("lib/notifications/header-polling.ts");
  assert.match(polling, /windowTarget\.addEventListener\("focus", refresh\)/);
  assert.match(polling, /documentTarget\.addEventListener\("visibilitychange", refresh\)/);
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
  const recommendationActionStart = dashboard.indexOf("  const openNotif = (n: TopbarNotif) =>");
  const recommendationActionEnd = dashboard.indexOf("  const primaryNotification =", recommendationActionStart);
  assert.ok(recommendationActionStart >= 0 && recommendationActionEnd > recommendationActionStart);
  const recommendationAction = dashboard.slice(recommendationActionStart, recommendationActionEnd);
  assert.match(recommendationAction, /if \(actionHref\) recordNotificationActionClick\(n\.id\)/);
  assert.match(recommendationAction, /navigateDashboardDestination\(actionHref, router\.push\)/);
  assert.doesNotMatch(recommendationAction, /setNotifs|setUnread|dashboardFetch|markNotificationRead/);
  assert.match(dashboard, /مشاهده تیکت پشتیبانی/);
  assert.match(dashboard, /مشاهده پرداخت‌ها و رسیدها/);
  assert.match(dashboard, /مشاهده کیف پول/);
  assert.doesNotMatch(dashboard, /مشاهده گفت‌وگوهای من/);
  assert.doesNotMatch(dashboard, /خواندنِ همه/);

  assert.doesNotMatch(header, /const primaryNotification = notifs\[0\] \?\? null/);
  assert.match(header, /notifs\.slice\(0, 8\)\.map/);
  assert.match(header, /href=\{notifHref\(n\)\}/);
  assert.match(header, /markOneNotifRead\(n\.id\)/);
  assert.match(header, /notificationActionLabel\(n\)/);
  assert.match(header, /body: JSON\.stringify\(\{ ids: \[id\] \}\)/);
  assert.match(header, /body: JSON\.stringify\(\{ all: true \}\)/);
  assert.match(header, /مشاهده همه اعلان‌ها/);
  assert.doesNotMatch(header, /مشاهده گفت‌وگوهای من/);

  for (const source of [dashboard, header]) {
    assert.match(source, /dashboardPaymentNotificationHref/);
    assert.match(source, /\["\/payment\/success", "\/payment\/failed", "\/payment\/receipt"\]/);
    assert.match(source, /`\/me\?view=payments&payment=\$\{encodeURIComponent\(orderCode\)\}`/);
  }
  assert.match(paymentRoute, /persistPaymentLifecycleNotification\(tx,/);
  assert.match(paymentRoute, /targetHref: "\/me\?view=wallet"/);
  assert.doesNotMatch(paymentRoute, /type: isWalletTopup \? "wallet_topup" : "payment_demo"/);
  assert.match(adminOperations, /`\/me\?view=payments&payment=\$\{encodeURIComponent\(transactionResult\.payment\.orderCode\)\}`/);
  assert.match(adminOperations, /`\/me\?view=payments&payment=\$\{encodeURIComponent\(outcome\.payment\.orderCode\)\}`/);
});

test("mobile header menu opens without reflowing the landing page", async () => {
  const header = await read("components/layout/Header.tsx");

  assert.match(header, /id="ravaj-mobile-menu"[\s\S]{0,420}absolute inset-x-2 top-\[72px\]/);
  assert.match(header, /transition-\[opacity,transform,visibility\]/);
  assert.match(header, /will-change-transform/);
  assert.match(header, /pointer-events-auto translate-y-0 scale-100 opacity-100/);
  assert.match(header, /pointer-events-none -translate-y-2 scale-\[0\.985\] opacity-0/);
  assert.match(header, /max-h-\[calc\(100dvh-88px\)\][\s\S]{0,120}overflow-y-auto/);
  assert.doesNotMatch(header, /transition-\[grid-template-rows,opacity,transform,margin\]/);
  assert.doesNotMatch(header, /grid-rows-\[(?:0|1)fr\]/);
  assert.doesNotMatch(header, /transitionDelay: isMenuOpen/);
});

