import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const build = readFileSync(new URL("../../scripts/vercel-build.mjs", import.meta.url), "utf8");
const repair = readFileSync(new URL("../../scripts/repair-personal-workspace-provisioning.ts", import.meta.url), "utf8");

test("approved database release repairs missing personal workspaces after migration and before doctor", () => {
  const release = readFileSync(new URL("../../scripts/db-release.mjs", import.meta.url), "utf8");
  const migrate = release.indexOf('["migrate", "deploy"]');
  const backfill = release.indexOf('["scripts/repair-personal-workspace-provisioning.ts"]');
  const doctor = release.indexOf('["scripts/database-doctor.ts"]');
  assert.ok(migrate >= 0 && backfill > migrate && doctor > backfill);
});

test("Personal workspace backfill is targeted and preserves the release gate", () => {
  assert.match(repair, /ensurePersonalWorkspaceForUser\(userId\)/);
  assert.match(repair, /workspaceMember\.upsert\(/);
  assert.match(repair, /workspace\.id !== workspaceId/);
  assert.match(repair, /existing\.type !== WorkspaceType\.personal/);
  assert.match(repair, /m\."role"::text = 'owner'/);
  assert.match(repair, /m\."status" = 'active'/);
  assert.doesNotMatch(repair, /\bdeleteMany\b|\bdelete\(|\bTRUNCATE\b|\bDROP\b/);
  assert.match(build, /run\(executable\("tsx"\), \["scripts\/database-doctor\.ts"\]\)/);
});
