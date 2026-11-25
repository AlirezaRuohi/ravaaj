import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative) => readFileSync(new URL(relative, import.meta.url), "utf8");

const settingsRoute = read("../../app/api/me/notification-settings/route.ts");
const settingsUi = read("../../components/notifications/NotificationSettingsV2Panel.tsx");
const events = read("../notifications/business-events.ts");
const products = read("../data/products.ts");
const needs = read("../data/needs.ts");
const campaigns = read("../data/campaigns.ts");
const adminProducts = read("../admin/product-management.ts");
const adminContent = read("../admin/content-management.ts");
const verifyOtp = read("../../app/api/auth/verify-otp/route.ts");

test("notification preferences are server-owned, versioned and conflict-aware", () => {
  assert.match(settingsRoute, /getSessionUserId/);
  assert.match(settingsRoute, /expectedEtag/);
  assert.match(settingsRoute, /PREFERENCE_CONFLICT/);
  assert.doesNotMatch(settingsRoute, /body\.userId/);
  assert.match(settingsRoute, /smsAvailable: false/);
});

test("user settings expose independent channels and per-event overrides", () => {
  assert.match(settingsUi, /داخل رواج/);
  assert.match(settingsUi, /اعلان دستگاه/);
  assert.match(settingsUi, /اعلان پیامکی فعلاً ارائه نمی‌شود/);
  assert.match(settingsUi, /پیروی از موضوع/);
  assert.match(settingsUi, /پیش‌فرض رواج/);
  assert.match(settingsUi, /<OverrideSelect/);
  assert.match(settingsUi, /role="radiogroup"/);
  assert.match(settingsUi, /pushDetailMode/);
});

test("real submissions emit durable events while draft product creation does not", () => {
  assert.match(products, /pending_review\) === ReviewStatus\.pending_review/);
  assert.match(products, /persistContentSubmittedEvents/);
  assert.match(needs, /persistContentSubmittedEvents/);
  assert.match(campaigns, /persistContentSubmittedEvents/);
  assert.match(events, /content:\$\{input\.kind\}:\$\{input\.entityId\}:submitted:/);
});

test("content review notifications require a real status transition and public reason is separate", () => {
  assert.match(events, /input\.beforeStatus === input\.afterStatus/);
  assert.match(adminProducts, /const rejectionReason = normalizeProductRejectionReason\(payload\.publicReason\)/);
  assert.match(adminProducts, /publicReason: rejecting \? rejectionReason : str\(payload\.publicReason\)/);
  assert.match(adminContent, /publicReason: str\(payload\.publicReason\)/);
  assert.doesNotMatch(adminProducts, /publicReason: str\(payload\.reason\)/);
});

test("successful registration admin event runs only for genuinely new users", () => {
  assert.match(verifyOtp, /if \(isNewUser\) \{/);
  assert.match(verifyOtp, /persistSuccessfulRegistrationAdminEvent/);
  assert.match(events, /user:\$\{input\.userId\}:registered/);
});

test("admin recipients are selected, active and permission checked instead of broadcast", () => {
  assert.match(events, /admin-recipients:\$\{eventType\}/);
  assert.match(events, /status: "active"/);
  assert.match(events, /hasPermission\(admin, permission\)/);
  assert.doesNotMatch(events, /findMany\(\{\s*where: \{ status: "active" \}\s*\}\)/);
});
