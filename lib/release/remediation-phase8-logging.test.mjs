import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("phase 8 server logging does not emit raw error objects on sensitive boundaries", async () => {
  const helper = await read("lib/observability/safe-log.ts");
  const api = await read("lib/http/api-errors.ts");
  const badge = await read("lib/public-profiles/plus-badge.ts");
  const overview = await read("app/api/me/dashboard-overview/route.ts");
  const growth = await read("lib/revenue/growth-tools.ts");

  assert.match(helper, /redacted-email/);
  assert.match(helper, /Bearer \[redacted\]/);
  assert.match(helper, /safeErrorSummary/);
  assert.match(api, /logServerError\("api_request_failed"/);
  assert.doesNotMatch(api, /console\.error\("API request failed", \{ scope, requestId, error \}\)/);
  assert.match(badge, /public_plus_badge_resolver_failed/);
  assert.match(overview, /dashboard_overview_content_failed/);
  assert.match(growth, /growth_tool_quota_rejected/);
  assert.doesNotMatch(growth, /workspaceId,\s*error/);
});

test("need idempotency migration matches Prisma nullable unique semantics", async () => {
  const migration = await read("prisma/migrations/20261002151500_need_submission_idempotency/migration.sql");
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS "needs_submissionKey_key"/);
  assert.doesNotMatch(migration, /WHERE "submissionKey" IS NOT NULL/);
});
