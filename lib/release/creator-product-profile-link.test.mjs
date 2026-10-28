import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const data = fs.readFileSync(path.join(root, "lib/data/products.ts"), "utf8");
const detail = fs.readFileSync(path.join(root, "components/products/RavajProductDetailPage.tsx"), "utf8");

test("published products link to active creator workspaces only when display identity is complete", () => {
  assert.match(data, /publicPublisherIdentity\?\.profileHref/);
  assert.match(data, /workspaceCreator\?\.status === "active"/);
  assert.match(data, /PUBLIC_REVIEW_STATUSES\.includes\(p\.status\)/);
  assert.match(data, /\x60\/creators\/\$\{encodeURIComponent\(workspaceCreator\.slug\)\}\x60/);
  assert.match(data, /profileHref: creatorProfileHref \?\? undefined/);
});

test("legacy public person profiles retain their original people route", () => {
  assert.match(data, /profileHref: \x60\/people\/\$\{encodeURIComponent\(legacyPersonIdentity\.profileSlug\)\}\x60/);
});

test("creator avatar and name use the same resolved public route with accessible pointer affordance", () => {
  assert.match(detail, /const creatorHref = displayIdentity\.profileHref/);
  assert.match(detail, /aria-label=\{\x60مشاهده پروفایل \$\{creatorName\}\x60\}/);
  assert.match(detail, /<Link href=\{creatorHref\} className="cursor-pointer/);
  assert.doesNotMatch(detail, /<Link href=\{\x60\/creators\/\$\{encodeURIComponent\(product\.creator\.profileSlug\)\}\x60\}/);
});
