import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("successful logins are never classified as account security changes", () => {
  const catalog = read("lib/notifications/catalog.ts");
  const templates = read("lib/notifications/templates.ts");
  const data = read("lib/data/notifications.ts");
  assert.match(catalog, /security_login: "account.login.new"/);
  assert.match(catalog, /security: "account.security.changed"/);
  assert.match(catalog, /"account.login.new": \{ label: "ورود جدید به حساب"/);
  assert.match(templates, /if \(eventType === "account.login.new"\)/);
  assert.match(templates, /title: "ورود جدید به حساب رواج"/);
  assert.match(templates, /if \(eventType === "account.security.changed"\)/);
  assert.match(data, /\.legacyType === "security_login"/);
  assert.match(data, /notification-delivery:/);
  assert.match(data, /where: \{ id: \{ in: deliveryIds \}, userId, channel: "in_app" \}/);
  assert.match(data, /buildNotificationCopy\("account.login.new", legacyLoginPayload, "USER"\)/);
});
test("account changes keep dedicated security copy and login routes keep their original events", () => {
  const templates = read("lib/notifications/templates.ts");
  const login = read("app/api/auth/verify-otp/route.ts");
  const passwordLogin = read("app/api/auth/password-login/route.ts");
  assert.match(templates, /title: "تنظیمات امنیتی حساب تغییر کرد"/);
  assert.match(login, /type: "security_login"/);
  assert.match(passwordLogin, /type: "security_login"/);
});
