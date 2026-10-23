import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const migration = fs.readFileSync(path.join(root, "prisma/migrations/20261023170000_rename_ferjad_creator_slug/migration.sql"), "utf8");
const service = fs.readFileSync(path.join(root, "lib/public-profiles/makers.ts"), "utf8");
const creatorPage = fs.readFileSync(path.join(root, "app/creators/[slug]/page.tsx"), "utf8");

test("Ferjad public URL changes only the expected personal workspace and preserves the old slug", () => {
  assert.match(migration, /personal-cmvdgze2n0009jg072oozb5tc/);
  assert.match(migration, /فرجاد-سامانه-شریف/);
  assert.match(migration, /w\.type::text = 'personal'/);
  assert.match(migration, /w\."createdByUserId" = expected_user_id/);
  assert.match(migration, /"workspace_slug_aliases"/);
  assert.match(migration, /UPDATE "workspaces"[\s\S]*?WHERE id = target_workspace_id AND slug = previous_slug/);
  assert.match(migration, /RAISE EXCEPTION 'Creator slug transition postcondition failed'/);
});

test("creator links redirect alias URLs to the new canonical creator path", () => {
  assert.match(service, /workspaceSlugAlias\.findUnique/);
  assert.match(creatorPage, /permanentRedirect\(`\/creators\/\$\{encodeURIComponent\(profile\.maker\.slug\)\}\`\)/);
});
