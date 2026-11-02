import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("CI applies the account-specific slug migration against a temporary matching workspace", async () => {
  const runner = await read("scripts/ci-migrate-deploy.mjs");
  const workflow = await read(".github/workflows/ci.yml");
  const migration = await read("prisma/migrations/20261023170000_rename_ferjad_creator_slug/migration.sql");

  assert.match(workflow, /node scripts\/ci-migrate-deploy\.mjs/);
  assert.match(runner, /20261023170000_rename_ferjad_creator_slug/);
  assert.match(runner, /runPrisma\(\["migrate", "deploy"\]\)/);
  assert.match(runner, /INSERT INTO "users"/);
  assert.match(runner, /INSERT INTO "workspaces"/);
  assert.match(runner, /personal-cmvdgze2n0009jg072oozb5tc/);
  assert.match(runner, /DELETE FROM "workspace_slug_aliases"/);
  assert.match(runner, /DELETE FROM "workspaces"/);
  assert.match(runner, /DELETE FROM "users"/);
  assert.match(migration, /Expected active personal creator workspace not found/);
});
