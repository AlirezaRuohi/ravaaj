import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import test from "node:test";
const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("public need badge has no automatic status fallback", () => {
  const src = read("lib/needs/public-badge.ts");
  assert.match(src, /\.publicNeedBadge/);
  assert.doesNotMatch(src, /NEED_SOLUTION_STATUS|deriveNeedSolutionStatuses|relatedProducts/);
  assert.match(src, /return ""/);
});
test("admin writes and removes only the need public badge", () => {
  const management = read("lib/admin/content-management.ts");
  const editor = read("app/admin/_components/ContentAdminClient.tsx");
  assert.match(management, /publicNeedBadge: payload\.publicNeedBadge !== undefined/);
  assert.match(management, /publicNeedBadge: readPublicNeedBadge\(meta\)/);
  assert.match(editor, /entity === "needs" \? \(/);
  assert.match(editor, /set\("publicNeedBadge", ""\)/);
  assert.match(editor, /publicNeedBadge: draft\.publicNeedBadge\.trim\(\)/);
  assert.match(editor, /value=\{draft\.publicNeedBadge\}/);
});
test("need list and details render only admin chosen public badge", () => {
  const api = read("lib/data/need-list.ts");
  const initial = read("app/needs/page.tsx");
  const client = read("app/needs/NeedsListClient.tsx");
  const detail = read("lib/data/needs.ts");
  assert.match(api, /publicNeedBadge: readPublicNeedBadge\(meta\)/);
  assert.match(initial, /getNeedListData/);
  assert.match(client, /item\.publicNeedBadge/);
  assert.doesNotMatch(client, /NEED_SOLUTION_STATUS\.none/);
  assert.match(detail, /tag: readPublicNeedBadge\(meta\)/);
  assert.doesNotMatch(detail, /tag: solutionStatus/);
  assert.match(read("app/needs/[slug]/page.tsx"), /<NeedDetailsClient initialNeed=\{need\}/);
  assert.match(read("app/needs/[slug]/NeedDetailsClient.tsx"), /\{need\.tag \? \(/);
  assert.match(client, /\{need\.status \? \(/);
});
