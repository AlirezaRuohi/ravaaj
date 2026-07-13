import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const migration = readFileSync(
  "prisma/migrations/20260714170000_phase3_durable_background_jobs/migration.sql",
  "utf8",
);
const orchestrator = readFileSync("lib/maintenance/daily-maintenance.ts", "utf8");
const queue = readFileSync("lib/jobs/background-queue.ts", "utf8");
const readiness = readFileSync("app/api/health/ready/route.ts", "utf8");
const observability = readFileSync("lib/observability/operations.ts", "utf8");

test("maintenance uses normalized durable tables instead of admin_records", () => {
  assert.match(schema, /model MaintenanceCheckpoint/);
  assert.match(schema, /model BackgroundJob/);
  assert.match(schema, /model CronRun/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "maintenance_checkpoints"/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "background_jobs"/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "cron_runs"/);
  assert.doesNotMatch(orchestrator, /prisma\.adminRecord/);
  assert.match(readiness, /ensureDailyMaintenanceCheckpoint/);
  assert.match(observability, /prisma\.cronRun\.create/);
});

test("daily maintenance is a persisted retryable queue", () => {
  assert.match(orchestrator, /enqueueBackgroundJob/);
  assert.match(orchestrator, /claimNextBackgroundJob/);
  assert.match(orchestrator, /completeBackgroundJob/);
  assert.match(orchestrator, /failBackgroundJob/);
  assert.match(queue, /pg_advisory_xact_lock/);
  assert.match(queue, /attempts:\s*\{ increment: 1 \}/);
  assert.match(queue, /retryDelaySeconds/);
  assert.match(queue, /status:\s*retryable \? "queued" : "failed"/);
});

test("daily jobs are idempotent and runtime bounded", () => {
  assert.match(orchestrator, /dedupeKey: `\$\{CHECKPOINT_JOB\}:\$\{runKey\}:\$\{job\.type\}`/);
  assert.match(orchestrator, /Date\.now\(\) >= deadlineAt - MIN_RELEASE_BUDGET_MS/);
  assert.match(orchestrator, /jobBudget\(job\.type\)/);
  assert.match(orchestrator, /pendingJobs > 0/);
});
