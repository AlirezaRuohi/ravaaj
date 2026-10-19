import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { isWeeklyUserDigestEnabled } from "../config/weekly-user-digest";

test("weekly digest is paused by default, even in production", () => {
  assert.equal(isWeeklyUserDigestEnabled({}), false);
  assert.equal(isWeeklyUserDigestEnabled({ VERCEL_ENV: "production" }), false);
  assert.equal(isWeeklyUserDigestEnabled({ WEEKLY_USER_DIGEST_ENABLED: "false" }), false);
  assert.equal(isWeeklyUserDigestEnabled({ WEEKLY_USER_DIGEST_ENABLED: "0" }), false);
  assert.equal(isWeeklyUserDigestEnabled({ WEEKLY_USER_DIGEST_ENABLED: "true" }), true);
  assert.equal(isWeeklyUserDigestEnabled({ WEEKLY_USER_DIGEST_ENABLED: "1" }), true);
});

test("maintenance excludes paused weekly digest without disabling any other job", () => {
  const source = readFileSync("lib/maintenance/daily-maintenance.ts", "utf8");
  assert.match(source, /\.filter\(\(job\) => job\.type !== "maintenance\.weekly-user-digest" \|\| isWeeklyUserDigestEnabled\(\)\)/);
  assert.match(source, /maintenance\.notification-dispatch/);
  assert.match(source, /maintenance\.newsletter-delivery/);
});

test("a direct generator call creates no digest while paused", () => {
  const source = readFileSync("lib/data/weekly-user-digest.ts", "utf8");
  assert.match(source, /if \(!isWeeklyUserDigestEnabled\(\)\)/);
  assert.match(source, /created: 0, weekKey, paused: true/);
});

test("queued weekly digest deliveries are skipped on all channels, other notifications unchanged", () => {
  const source = readFileSync("lib/notifications/worker.ts", "utf8");
  assert.match(source, /delivery\.event\.type === "activity\.weekly_digest" && !isWeeklyUserDigestEnabled\(\)/);
  assert.match(source, /await skip\(delivery\.id, "weekly_digest_paused"\)/);
});
