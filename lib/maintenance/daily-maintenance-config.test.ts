import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

type VercelConfig = {
  crons?: Array<{ path?: string; schedule?: string }>;
};

test("Vercel Hobby uses exactly one once-daily maintenance cron", async () => {
  const root = process.cwd();
  const config = JSON.parse(
    await readFile(path.join(root, "vercel.json"), "utf8"),
  ) as VercelConfig;
  const crons = config.crons ?? [];

  assert.equal(crons.length, 1);
  assert.equal(crons[0]?.path, "/api/cron/daily-maintenance");
  assert.equal(crons[0]?.schedule, "23 2 * * *");

  const schedule = String(crons[0]?.schedule ?? "").trim().split(/\s+/);
  assert.equal(schedule.length, 5);
  assert.match(schedule[0] ?? "", /^\d+$/);
  assert.match(schedule[1] ?? "", /^\d+$/);
  assert.equal(schedule[2], "*");
  assert.equal(schedule[3], "*");
  assert.equal(schedule[4], "*");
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
