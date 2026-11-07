import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("authenticated CI acceptance tests real editorial APIs and role isolation", () => {
  const source = read("tests/blog/editorial-cms-authenticated-acceptance.spec.ts");
  assert.match(source, /process\.env\.CI === "true"/);
  assert.match(source, /RUN_DB_INTEGRATION_TESTS/);
  assert.match(source, /127\.0\.0\.1:3005/);
  assert.match(source, /\/control-room\/access\/session/);
  for (const token of [
    "/api/admin/blog", "submit_review", "approve", "publish", "/blog/feed.xml",
    "/admin/articles/seo", "/api/admin/blog/analytics", "deletionArchive",
  ]) assert.ok(source.includes(token), token);
  assert.match(source, /toBe\(403\)/);
});
