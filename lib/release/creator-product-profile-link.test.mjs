import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const data = fs.readFileSync(path.join(root, "lib/data/products.ts"), "utf8");
const detail = fs.readFileSync(path.join(root, "components/products/RavajProductDetailPage.tsx"), "utf8");

test("products only link to explicitly published creator profiles", () => {
  const publisher = fs.readFileSync(path.join(root, "lib/public-profiles/publisher-identity.ts"), "utf8");
  const cards = fs.readFileSync(path.join(root, "app/products/ProductListClient.tsx"), "utf8");
  assert.match(publisher, /organizationIsPublished/);
  assert.match(publisher, /profileHref: organizationIsPublished/);
  assert.match(data, /const creatorProfileHref = publisherIdentity\?\.profileHref/);
  assert.match(data, /profileHref: creatorProfileHref \?\? undefined/);
  assert.doesNotMatch(cards, /profileHref: `\/creators\/\$\{encodeURIComponent\(p\.ownerWorkspaceSlug\)\}/);
  assert.doesNotMatch(data, /ownerWorkspaceSlug:/);
});

test("legacy public person profiles retain their original people route", () => {
  assert.match(data, /legacyPublicCreator\.username/);
  assert.match(data, /profileHref: `\/people\/\$\{encodeURIComponent\(legacyPublicCreator\.username\)\}`/);
});

test("creator avatar and name use the same resolved public route with accessible pointer affordance", () => {
  assert.match(detail, /const creatorHref = creatorName\.trim\(\) === "سازنده رواج" \? null : product\.creator\.profileHref/);
  assert.match(detail, /aria-label=\{\x60مشاهده پروفایل \$\{creatorName\}\x60\}/);
  assert.match(detail, /<Link href=\{creatorHref\} className="cursor-pointer/);
  assert.doesNotMatch(detail, /<Link href=\{\x60\/creators\/\$\{encodeURIComponent\(product\.creator\.profileSlug\)\}\x60\}/);
});


test("placeholder maker has no profile link on the product detail while real creators retain existing links", () => {
  const resolveHref = (name, href) => name.trim() === "سازنده رواج" ? null : href;
  assert.equal(resolveHref("سازنده رواج", "/creators/placeholder"), null);
  assert.equal(resolveHref(" سازنده رواج ", "/people/placeholder"), null);
  assert.equal(resolveHref("فرجاد سامانه شریف", "/creators/farjad"), "/creators/farjad");
  assert.match(detail, /\{creatorHref \? \(/);
  assert.match(detail, /\) : avatar\}/);
});


test("private creators cannot inherit an automatic public workspace link", () => {
  assert.match(data, /const creatorProfileHref = publisherIdentity\?\.profileHref/);
  assert.match(data, /profileHref: creatorProfileHref \?\? undefined/);
  assert.doesNotMatch(data, /\.\.\.baseCreator/);
});
