import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("admin service status page is protected by dedicated RBAC permission", () => {
  const config = read("app/admin/_lib/admin-config.ts");
  const rbac = read("lib/auth/admin-rbac.ts");
  const route = read("app/api/admin/system-status/route.ts");
  const management = read("app/admin/_components/AdminManagementClient.tsx");

  assert.match(config, /slug: "system-status"/);
  assert.match(rbac, /"system-status"[^\n]+system_status\.view/);
  assert.match(rbac, /"ادمین عملیات": \["system_status\.view"/);
  assert.match(rbac, /super_admin: \["\*"\]/);
  assert.match(route, /canAccessAdminRoute\(session, "system-status", "read"\)/);
  assert.match(management, /"ادمین عملیات"/);
});

test("admin status telemetry uses a read-only cached live probe and sanitized operational alerts", () => {
  const service = read("lib/observability/admin-system-status.ts");
  const publicStatus = read("lib/observability/public-system-status.ts");
  const operations = read("lib/observability/operations.ts");
  const client = read("app/admin/_components/AdminSystemStatusClient.tsx");

  assert.match(service, /getSharedLiveSystemStatus/);
  assert.match(publicStatus, /getSharedLiveSystemStatus = publicReadCache/);
  assert.match(service, /unstable_cache/);
  assert.match(service, /ADMIN_LIVE_REVALIDATE_SECONDS = 30/);
  assert.match(service, /admin-system-live-v1/);
  assert.doesNotMatch(service, /capturePublicSystemStatus/);
  assert.doesNotMatch(service, /PublicStatusHistoryPoint/);
  assert.match(publicStatus, /export async function buildLiveSystemStatus/);
  assert.match(publicStatus, /export async function capturePublicSystemStatus/);
  assert.match(service, /prisma\.adminRecord\.findMany/);
  assert.match(service, /prisma\.backgroundJob\.findMany/);
  assert.match(service, /prisma\.cronRun\.findMany/);
  assert.match(service, /prisma\.mediaProcessingJob\.findMany/);
  assert.match(service, /SENSITIVE_KEY/);
  assert.match(service, /liveServiceAlerts/);
  assert.match(service, /Bearer \[redacted\]/);
  assert.match(service, /"repaired"/);
  assert.match(service, /ACTIVE_INCIDENT_WINDOW_MS/);
  assert.match(service, /latestCronByJob/);
  assert.match(service, /inferServiceId\(scope, message\)/);
  assert.match(operations, /resolveOperationalScope/);
  assert.match(operations, /successfulMaintenanceScopes/);
  assert.match(operations, /scope-recovered/);
  assert.match(client, /\/api\/admin\/system-status/);
  assert.match(client, /REFRESH_MS = 30_000/);
  assert.match(client, /هشدارهای فعال/);
  assert.match(client, /موارد دارای اختلال/);
  assert.match(client, /کپی همه خطاها/);
  assert.match(client, /alert\.details/);
});
