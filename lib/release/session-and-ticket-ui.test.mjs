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

test("ticket status filters use the balanced shared dashboard controls", () => {
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");
  const controls = read("app/(dashboard)/me/_components/DashboardCollectionUi.tsx");
  assert.match(dashboard, /usePersistentCollectionView\("rawag-dashboard-support-tickets-view", "list"\)/);
  assert.match(dashboard, /searchPlaceholder="جست‌وجو در عنوان یا دسته تیکت…"/);
  assert.match(dashboard, /\{ value: "all", label: "همه", count: tickets\.length \}/);
  assert.match(dashboard, /\{ value: "open", label: "در جریان", count: openCount \}/);
  assert.match(dashboard, /\{ value: "closed", label: "بسته‌شده", count: closedCount \}/);
  assert.match(controls, /inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl/);
  assert.match(controls, /px-3 pb-4 pt-4/);
  assert.match(controls, /rounded-full px-1\.5 py-0\.5 text-\[9px\]/);
});
