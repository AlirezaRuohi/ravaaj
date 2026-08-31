import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("public status page exposes a sanitized cached health surface", () => {
  const route = read("app/api/status/route.ts");
  const service = read("lib/observability/public-system-status.ts");

  assert.match(route, /s-maxage=60/);
  assert.match(route, /stale-while-revalidate=300/);
  assert.match(service, /unstable_cache/);
  assert.match(service, /redis\.ping\(\)/);
  assert.match(service, /prisma\.\$queryRaw`SELECT 1`/);
  assert.match(service, /getSmsIrConfig/);
  assert.doesNotMatch(route, /HEALTHCHECK_SECRET|CRON_SECRET|SMS_IR_API_KEY|RESEND_API_KEY/);
  assert.doesNotMatch(service, /apiKey:\s*|secret:\s*|token:\s*/i);
});

test("status UI and footer use live public status instead of a hard-coded green claim", () => {
  const page = read("components/status/StatusPageClient.tsx");
  const badge = read("components/status/ServiceStatusBadge.tsx");
  const footer = read("components/layout/Footer.tsx");

  assert.match(page, /وضعیت سرویس‌ها/);
  assert.match(page, /اختلال‌های فعال/);
  assert.match(badge, /fetch\("\/api\/status"\)/);
  assert.match(footer, /<ServiceStatusBadge \/>/);
  assert.doesNotMatch(footer, /<span>همه سرویس‌ها فعال<\/span>/);
});
