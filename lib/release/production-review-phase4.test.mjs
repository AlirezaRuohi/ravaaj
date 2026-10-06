import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("phase 4 Plus crown uses the avatar lower-end edge and scales with avatar size", () => {
  const avatar = read("components/identity/IdentityAvatar.tsx");
  const badge = read("components/identity/PlusBadge.tsx");
  assert.match(avatar, /<PlusBadge avatar/);
  assert.match(avatar, /-bottom-\[6%\]/);
  assert.match(avatar, /-end-\[6%\]/);
  assert.match(badge, /h-\[30%\]/);
  assert.match(badge, /max-h-6/);
  assert.match(badge, /h-\[58%\]/);
});

test("phase 4 support FAQ derives payment wording from the registered gateway mode", () => {
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");
  const gatewayApi = read("app/api/payment-gateways/route.ts");
  const gateways = read("lib/payments/gateways.ts");
  assert.doesNotMatch(dashboard, /درگاه فعلی در محیط غیرعملیاتی اجرا می‌شود/);
  assert.match(dashboard, /fetch\("\/api\/payment-gateways"/);
  assert.match(dashboard, /modes\.includes\("live"\)/);
  assert.match(dashboard, /modes\.includes\("sandbox"\)/);
  assert.match(gatewayApi, /listAvailablePaymentGateways/);
  assert.match(gateways, /mode:\s*row\.mode as PaymentGatewayMode/);
});

test("phase 4 notification settings keep accessible switches and rollback failed optimistic changes", () => {
  const account = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const notificationCenter = read("app/(dashboard)/me/_components/NotificationCenterPanel.tsx");
  const settings = read("components/notifications/NotificationSettingsV2Panel.tsx");
  const route = read("app/api/me/notification-settings/route.ts");
  assert.doesNotMatch(account, /NotificationSettingsV2Panel/);
  assert.match(notificationCenter, /<NotificationSettingsV2Panel \/>/);
  assert.match(settings, /role="switch"/);
  assert.match(settings, /aria-checked=\{checked\}/);
  assert.match(settings, /disabled=\{Boolean\(busyKey\) \|\| emailDisabled\}/);
  assert.match(settings, /applyAuthoritative\(previous\)/);
  assert.match(settings, /confirmedRef/);
  assert.match(settings, /inFlightRef/);
  assert.match(settings, /PREFERENCE_CONFLICT/);
  assert.match(settings, /currentData\.capabilities\.verifiedEmail/);
  assert.match(settings, /title: "ایمیل"/);
  assert.match(settings, /\{ channels: \{ \[row\.key\]: !checked \} \}/);
  assert.match(route, /VERIFIED_EMAIL_REQUIRED/);
  assert.match(route, /expectedEtag/);
});

test("phase 4 identity switching and Plus entitlement remain fail-closed contracts", () => {
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");
  const plusPolicy = read("lib/public-profiles/plus-badge-policy.test.ts");
  assert.match(dashboard, /workspaceKey=\{dashboardWorkspaceKey\}/);
  assert.match(dashboard, /<ProductsDashboardPanel key=\{workspaceKey\}/);
  assert.match(dashboard, /<ProductSubmitForm key=\{workspaceKey\}/);
  assert.match(plusPolicy, /start-inclusive and end-exclusive period/);
  assert.match(plusPolicy, /planKey:\s*"free"/);
});
