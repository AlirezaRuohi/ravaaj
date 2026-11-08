import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const read = (file) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

test("public product responses do not select or spread private account creator data", () => {
  const data = read("lib/data/products.ts");
  assert.doesNotMatch(data, /creator: \{ select: \{ name: true/);
  assert.doesNotMatch(data, /\.\.\.baseCreator/);
  assert.doesNotMatch(data, /\? baseCreator\b/);
  assert.match(data, /const legacyCreator = \(meta\.creator \?\? \{\}\)/);
  assert.match(data, /const publicCreatorName = selectedPublisher\?\.displayName/);
  assert.match(data, /creator: ProductDetail\["creator"\] = \{/);
  assert.match(data, /profileHref: creatorProfileHref \?\? undefined/);
});

test("public product search cannot be used to infer private account names", () => {
  const data = read("lib/data/products.ts");
  const search = read("lib/data/public-search.ts");
  assert.doesNotMatch(data, /OR COALESCE\(p\."creatorName"/);
  assert.doesNotMatch(data, /\{ creatorName: \{ contains: query/);
  assert.doesNotMatch(search, /p\.creatorName/);
});

test("unpublished organization identity is not visible and has no profile link", () => {
  const publisher = read("lib/public-profiles/publisher-identity.ts");
  assert.match(publisher, /organizationIsPublished = workspace\.publicProfile\?\.visibility === "public"/);
  assert.match(publisher, /workspace\.publicProfile\?\.visibility === "unlisted"/);
  assert.match(publisher, /profileHref: organizationIsPublished/);
  assert.match(read("lib/public-profiles/makers.ts"), /type: "organization", publicProfile: \{ is: \{ visibility:/);
  assert.match(publisher, /: NEUTRAL_PUBLISHER_NAME/);
});

test("product cards never synthesize links from unpublished workspaces", () => {
  const list = read("app/products/ProductListClient.tsx");
  assert.match(list, /publisher: p\.publisher,/);
  assert.doesNotMatch(list, /ownerWorkspaceSlug/);
});

test("long product social URLs are bounded and labels retain room", () => {
  const detail = read("components/products/RavajProductDetailPage.tsx");
  const link = read("components/shared/PublicExternalValue.tsx");
  assert.match(detail, /sm:grid-cols-\[minmax\(0,0\.9fr\)_minmax\(0,1\.5fr\)\]/);
  assert.match(detail, /\[overflow-wrap:anywhere\]/);
  assert.match(link, /min-w-0 flex-1 truncate/);
  assert.doesNotMatch(link, /sm:w-auto sm:max-w-\[300px\]/);
});
