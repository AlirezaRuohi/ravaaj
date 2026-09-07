import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("public status page exposes sanitized live probes with durable history capture", () => {
  const route = read("app/api/status/route.ts");
  const summaryRoute = read("app/api/status/summary/route.ts");
  const snapshotRoute = read("app/api/cron/status-snapshot/route.ts");
  const service = read("lib/observability/public-system-status.ts");
  const schema = read("prisma/schema.prisma");
  const vercel = JSON.parse(read("vercel.json"));

  assert.match(route, /private, no-store/);
  assert.match(summaryRoute, /s-maxage=300/);
  assert.match(service, /unstable_cache/);
  assert.match(service, /revalidate: 60/);
  assert.match(service, /SNAPSHOT_BUCKET_MS = 5 \* 60_000/);
  assert.match(service, /HISTORY_SEGMENTS = 30/);
  assert.match(service, /HISTORY_INTERVAL_MS = 24 \* 60 \* 60_000/);
  assert.match(service, /serviceStatusSnapshot\.upsert/);
  assert.match(service, /capturePublicSystemStatus/);
  assert.match(service, /prunePublicStatusSnapshots/);
  assert.match(service, /redis\.ping\(\)/);
  assert.match(service, /prisma\.\$queryRaw`SELECT 1`/);
  assert.match(service, /getSmsIrConfig/);
  assert.match(schema, /model ServiceStatusSnapshot/);

  assert.match(snapshotRoute, /CRON_SECRET/);
  assert.match(snapshotRoute, /capturePublicSystemStatus/);
  assert.match(snapshotRoute, /serviceStatusSnapshot\.findFirst/);
  assert.match(snapshotRoute, /reportOperationalError\("cron:status-snapshot"/);
  assert.match(snapshotRoute, /Status snapshot was not persisted/);

  const statusCron = vercel.crons?.find((cron) => cron.path === "/api/cron/status-snapshot");
  const maintenanceCron = vercel.crons?.find((cron) => cron.path === "/api/cron/daily-maintenance");
  assert.equal(statusCron?.schedule, "17 14 * * *");
  assert.equal(maintenanceCron?.schedule, "23 2 * * *");

  assert.doesNotMatch(route, /HEALTHCHECK_SECRET|CRON_SECRET|SMS_IR_API_KEY|RESEND_API_KEY/);
  assert.doesNotMatch(summaryRoute, /HEALTHCHECK_SECRET|CRON_SECRET|SMS_IR_API_KEY|RESEND_API_KEY/);
});

test("status UI explains real history coverage and uses human status copy", () => {
  const page = read("components/status/StatusPageClient.tsx");
  const badge = read("components/status/ServiceStatusBadge.tsx");
  const footer = read("components/layout/Footer.tsx");
  const maintenance = read("lib/maintenance/daily-maintenance.ts");

  assert.match(page, /cursor-pointer/);
  assert.match(page, /آخرین بررسی:/);
  assert.match(page, /وضعیت امروز و سابقه ۳۰ روز اخیر/);
  assert.match(page, /روز ثبت شده/);
  assert.match(page, /تاریخچه از زمان فعال‌شدن پایش تکمیل می‌شود/);
  assert.match(page, /strokeDasharray="18 54"/);
  assert.match(page, /<animate attributeName="stroke-dashoffset"/);
  assert.match(page, /motion-safe:animate-pulse/);
  assert.match(page, /service\.history\.map/);
  assert.match(page, /در حال حاضر اختلال فعالی گزارش نشده است/);
  assert.doesNotMatch(page, /وضعیت زنده و تاریخچه واقعی/);
  assert.doesNotMatch(page, /0 سرویس|۰ سرویس/);

  assert.match(badge, /fetch\("\/api\/status\/summary"/);
  assert.match(badge, /5 \* 60_000/);
  assert.match(badge, /چند سرویس نیاز به بررسی دارد/);
  assert.match(footer, /<ServiceStatusBadge \/>/);

  // Daily maintenance remains a second independent capture opportunity while
  // the dedicated cron guarantees that status history is not page-view driven.
  assert.match(maintenance, /maintenance\.status-snapshot/);
  assert.match(maintenance, /capturePublicSystemStatus/);
  assert.doesNotMatch(footer, /<span>همه سرویس‌ها فعال<\/span>/);
});
