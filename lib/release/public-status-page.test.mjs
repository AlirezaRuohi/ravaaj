import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("public status page keeps live probes read-only and stores only daily history", () => {
  const route = read("app/api/status/route.ts");
  const summaryRoute = read("app/api/status/summary/route.ts");
  const service = read("lib/observability/public-system-status.ts");
  const maintenance = read("lib/maintenance/daily-maintenance.ts");
  const schema = read("prisma/schema.prisma");
  const vercel = JSON.parse(read("vercel.json"));

  assert.match(route, /public, s-maxage=300, stale-while-revalidate=300/);
  assert.doesNotMatch(route, /private, no-store/);
  assert.match(summaryRoute, /s-maxage=300/);

  assert.match(service, /unstable_cache/);
  assert.match(service, /LIVE_REVALIDATE_SECONDS = 5 \* 60/);
  assert.match(service, /HISTORY_REVALIDATE_SECONDS = 60 \* 60/);
  assert.doesNotMatch(service, /SNAPSHOT_BUCKET_MS/);
  assert.match(service, /HISTORY_SEGMENTS = 30/);
  assert.match(service, /HISTORY_INTERVAL_MS = 24 \* 60 \* 60_000/);
  assert.match(service, /utcDayStart/);
  assert.match(service, /recordDailyStatusSnapshot/);
  assert.match(service, /serviceStatusSnapshot\.upsert/);
  assert.match(service, /prunePublicStatusSnapshots/);
  assert.match(service, /serviceStatusSnapshot\.deleteMany/);
  assert.match(service, /redis\.ping\(\)/);
  assert.match(service, /prisma\.\$queryRaw`SELECT 1`/);
  assert.match(service, /getSmsIrConfig/);
  assert.match(schema, /model ServiceStatusSnapshot/);

  const publicReadStart = service.indexOf("export async function getPublicSystemStatus");
  const publicReadEnd = service.indexOf("export async function getPublicStatusSummary");
  assert.ok(publicReadStart >= 0 && publicReadEnd > publicReadStart);
  const publicRead = service.slice(publicReadStart, publicReadEnd);
  assert.doesNotMatch(publicRead, /recordDailyStatusSnapshot|\.upsert\(|\.deleteMany\(/);

  const captureStart = service.indexOf("export async function capturePublicSystemStatus");
  const captureEnd = service.indexOf("export async function getPublicSystemStatus");
  assert.ok(captureStart >= 0 && captureEnd > captureStart);
  assert.match(service.slice(captureStart, captureEnd), /recordDailyStatusSnapshot/);

  assert.match(maintenance, /maintenance\.status-snapshot/);
  assert.match(maintenance, /priority:\s*120/);
  assert.match(maintenance, /capturePublicSystemStatus/);
  assert.match(maintenance, /prunePublicStatusSnapshots/);

  assert.equal(vercel.crons?.length, 1);
  assert.equal(vercel.crons?.[0]?.path, "/api/cron/daily-maintenance");
  assert.equal(vercel.crons?.[0]?.schedule, "23 2 * * *");

  assert.doesNotMatch(route, /HEALTHCHECK_SECRET|CRON_SECRET|SMS_IR_API_KEY|RESEND_API_KEY/);
  assert.doesNotMatch(summaryRoute, /HEALTHCHECK_SECRET|CRON_SECRET|SMS_IR_API_KEY|RESEND_API_KEY/);
});

test("status UI explains real history coverage and refreshes through the five-minute edge cache", () => {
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
  assert.match(page, /fetch\("\/api\/status"\)/);
  assert.match(page, /5 \* 60_000/);
  // The header should stay minimalist without repeating the refresh cadence as a badge.
  assert.match(page, /پایش خودکار رواج/);
  assert.doesNotMatch(page, /هر ۵ دقیقه/);
  // Keep only the main overview heartbeat; the header uses a different visual cue.
  assert.equal(page.split("<HeartbeatSignal").length - 1, 1);
  assert.doesNotMatch(page, /<HeartbeatSignal[^>]*compact/);
  assert.doesNotMatch(page, /cache:\s*"no-store"/);
  assert.doesNotMatch(page, /وضعیت زنده و تاریخچه واقعی/);
  assert.doesNotMatch(page, /0 سرویس|۰ سرویس/);

  assert.match(badge, /fetch\("\/api\/status\/summary"/);
  assert.match(badge, /5 \* 60_000/);
  assert.match(badge, /اختلال جزئی در سرویس‌ها/);
  assert.doesNotMatch(badge, /چند سرویس نیاز به بررسی دارد/);
  assert.match(footer, /<ServiceStatusBadge \/>/);

  assert.match(maintenance, /maintenance\.status-snapshot/);
  assert.match(maintenance, /capturePublicSystemStatus/);
  assert.doesNotMatch(footer, /<span>همه سرویس‌ها فعال<\/span>/);
});
