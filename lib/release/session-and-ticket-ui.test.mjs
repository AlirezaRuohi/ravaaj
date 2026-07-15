import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

test("account sessions are listed and revoked selectively", () => {
  const sessionStore = read("lib/auth/session.ts");
  const route = read("app/api/me/security/sessions/route.ts");
  const panel = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");

  assert.match(sessionStore, /export async function listUserSessions/);
  assert.match(sessionStore, /export async function revokeSelectedUserSessions/);
  assert.match(sessionStore, /publicSessionId\(sessionId\)/);
  assert.match(route, /export async function GET\(request: Request\)/);
  assert.match(route, /export async function DELETE\(request: Request\)/);
  assert.match(panel, /function ActiveSessionsModal/);
  assert.match(panel, /method: "DELETE"/);
  assert.match(panel, /مدیریت نشست‌ها/);
  assert.doesNotMatch(panel, /همه نشست‌های فعال به‌جز همین مرورگر را از حساب خارج کن/);
});

test("ticket status filters have balanced height and spacing", () => {
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");
  assert.match(dashboard, /grid grid-cols-3 gap-2 rounded-\[18px\]/);
  assert.match(dashboard, /flex min-h-10 items-center justify-center gap-2/);
  assert.match(dashboard, /inline-flex h-5 min-w-5 items-center justify-center/);
});
