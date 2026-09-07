import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

type VercelConfig = {
  crons?: Array<{ path?: string; schedule?: string }>;
};

function assertOnceDailySchedule(scheduleValue: string | undefined) {
  const schedule = String(scheduleValue ?? "").trim().split(/\s+/);
  assert.equal(schedule.length, 5);
  assert.match(schedule[0] ?? "", /^\d+$/);
  assert.match(schedule[1] ?? "", /^\d+$/);
  assert.equal(schedule[2], "*");
  assert.equal(schedule[3], "*");
  assert.equal(schedule[4], "*");
}

test("Vercel Hobby keeps maintenance and status capture as once-daily cron jobs", async () => {
  const root = process.cwd();
  const config = JSON.parse(
    await readFile(path.join(root, "vercel.json"), "utf8"),
  ) as VercelConfig;
  const crons = config.crons ?? [];

  assert.equal(crons.length, 2);

  const byPath = new Map(crons.map((cron) => [cron.path, cron.schedule]));
  assert.equal(byPath.get("/api/cron/daily-maintenance"), "23 2 * * *");
  assert.equal(byPath.get("/api/cron/status-snapshot"), "17 14 * * *");

  for (const cron of crons) {
    assertOnceDailySchedule(cron.schedule);
  }
});

test("legacy cron endpoints cannot execute maintenance work", async () => {
  const root = process.cwd();
  const legacyRoutes = [
    "app/api/cron/campaign-lifecycle/route.ts",
    "app/api/cron/media-maintenance/route.ts",
  ];

  for (const relativePath of legacyRoutes) {
    const source = await readFile(path.join(root, relativePath), "utf8");
    assert.match(source, /status:\s*410/);
    assert.doesNotMatch(source, /runCampaignLifecycle|reconcileBrokenMediaReferences/);
  }
});
