import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("creator product edit uploads carry product ownership and canonical media usage", async () => {
  const form = await read("components/creator/ProductSubmitForm.tsx");
  assert.match(form, /fd\.append\("entityType", mediaOwner\.entityType\)/);
  assert.match(form, /fd\.append\("entityId", mediaOwner\.entityId\)/);
  assert.match(form, /const mediaOwner = isEditMode && productSlug \? \{ entityType: "product" as const, entityId: productSlug \} : undefined/);
  assert.match(form, /<Step2[^\n]*mediaOwner=\{mediaOwner\}/);
  assert.match(form, /<Step3[^\n]*mediaOwner=\{mediaOwner\}/);
  for (const usage of ["icon", "cover", "gallery", "video", "badge"]) {
    assert.match(form, new RegExp(`uploadToServer\\(file, "(?:image|video)", "${usage}", mediaOwner\\)`));
  }
});

test("managed media reassignment synchronizes both persistence records without approving content", async () => {
  const media = await read("lib/admin/media-management.ts");
  const start = media.indexOf("export async function reassignUserManagedMediaOwnerFromValue(");
  const end = media.indexOf("export async function validateUserOwnedMediaUrl(", start);
  assert.ok(start >= 0 && end > start);
  const helper = media.slice(start, end);
  assert.match(helper, /currentOwnerType === "user" && currentOwnerId === userId/);
  assert.match(helper, /currentOwnerType === ownerType && currentOwnerId === ownerId/);
  assert.match(helper, /tx\.adminRecord\.update/);
  assert.match(helper, /tx\.mediaAsset\.updateMany/);
  assert.match(helper, /attachmentStatus: "attached"/);
  assert.doesNotMatch(helper, /status:\s*"approved"/);
  assert.doesNotMatch(helper, /reviewStatus:\s*"approved"/);
  assert.doesNotMatch(helper, /publicVisibility:\s*"public"/);
});

test("successful direct product edits attach uploaded media after the product write", async () => {
  const products = await read("lib/data/products.ts");
  assert.match(products, /await prisma\.product\.update\(\{ where: \{ slug \}, data: \{ \.\.\.data, metadata: meta as Prisma\.InputJsonValue \} \}\);\s*await reassignUserManagedMediaOwnerFromValue\(\{\s*value: fields,\s*userId,\s*ownerType: "product",\s*ownerId: p\.id,/);
});
