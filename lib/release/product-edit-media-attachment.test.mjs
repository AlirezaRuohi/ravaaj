import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("creator product media uploads use canonical media usage and remain temporary until save", async () => {
  const form = await read("components/creator/ProductSubmitForm.tsx");
  assert.match(form, /if \(usage\) fd\.append\("usage", usage\)/);
  assert.doesNotMatch(form, /ProductMediaOwner|mediaOwner|fd\.append\("entityType"/);
  for (const usage of ["icon", "cover", "gallery", "video", "badge", "document"]) {
    assert.match(form, new RegExp(`uploadToServer\\(file, "(?:image|video|document)", "${usage}"(?:,|\\))`));
  }
});

test("managed media reassignment synchronizes both persistence records without approving content", async () => {
  const media = await read("lib/media/records.ts");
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

test("admin media approval synchronizes moderation state to normalized media assets", async () => {
  const media = await read("lib/media/records.ts");
  const start = media.indexOf("export async function markManagedMediaAttachedFromValue(");
  const end = media.indexOf("export async function reassignUserManagedMediaOwnerFromValue(", start);
  assert.ok(start >= 0 && end > start);
  const helper = media.slice(start, end);
  assert.match(helper, /tx\.adminRecord\.update/);
  assert.match(helper, /tx\.mediaAsset\.updateMany/);
  assert.match(helper, /status: nextStatus/);
  assert.match(helper, /reviewStatus: nextStatus/);
  assert.match(helper, /publicVisibility: nextVisibility/);
  assert.match(helper, /nextStatus = cleanStr\(data\.status\) === "removed" \? "removed" : "approved"/);
});

test("successful direct product edits attach uploaded media only after the product write", async () => {
  const products = await read("lib/data/products.ts");
  const body = products.slice(products.indexOf("export async function dbUpdateProduct"), products.indexOf("export async function dbApplyApprovedProductEdit"));
  const attach = body.indexOf("await reassignUserManagedMediaOwnerFromValue");
  const direct = body.indexOf("await prisma.product.update");
  const transaction = body.indexOf("await prisma.$transaction(async (tx)", body.indexOf("const draftReceipt"));
  const transactional = body.indexOf("await tx.product.updateMany", transaction);
  assert.ok(transaction > 0 && transactional > transaction && direct > transactional && attach > direct);
  assert.match(body.slice(transaction, direct), /where: \{ id: p\.id, status: p\.status, updatedAt: p\.updatedAt, ownerWorkspaceId: p\.ownerWorkspaceId \}/);
  assert.match(body.slice(transactional, direct), /if \(!updated\.count\) throw new PublicRequestError/);
  assert.match(body, /await reassignUserManagedMediaOwnerFromValue\(\{\s*value: fields,\s*userId,\s*ownerType: "product",\s*ownerId: p\.id,/);
});

