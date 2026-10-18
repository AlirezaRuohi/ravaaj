import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("admin product media deletion detaches draft references without hard-deleting files still in use", async () => {
  const editor = await read("app/admin/_components/ProductAdminClient.tsx");
  const storage = await read("lib/admin/media-management.ts");
  assert.match(storage, /if \(references\.length && body\.forceDetach !== true\)/);
  assert.match(storage, /status: 409/);
  assert.doesNotMatch(editor, /method: "DELETE"[,\s\S]*?\/api\/admin\/media/);
  assert.doesNotMatch(editor, /onDeleteMediaUrl/);
  assert.match(editor, /function confirmMediaRemoval\(\)/);
  assert.match(editor, /if \(candidate\.kind === "icon"\) return \{ \.\.\.prev, iconImage: "" \}/);
  assert.match(editor, /setMediaDeleteCandidate\(\{ kind: draft\.coverImage === src \? "cover" : "gallery", src \}\)/);
  assert.doesNotMatch(editor, /gallery-cover/);
  assert.match(editor, /coverImage: "",\s*gallery: prev\.gallery\.filter\(\(item\) => item\.src !== candidate\.src\)/);
  assert.match(editor, /return \{ \.\.\.prev, videoUrl: "" \}/);
  assert.match(editor, /این رسانه با ذخیره تغییرات از محصول جدا می‌شود/);
});

test("replacement uploads do not mutate the live product before final admin save", async () => {
  const editor = await read("app/admin/_components/ProductAdminClient.tsx");
  const media = await read("lib/admin/media-management.ts");
  assert.match(editor, /fd\.append\("entityType", "admin"\)/);
  assert.doesNotMatch(editor, /fd\.append\("entityType", "product"\)/);
  assert.doesNotMatch(editor, /fd\.append\("entityId", draft\.id\)/);
  assert.match(media, /if \(ownerType === "product"\)/);
  assert.match(editor, /coverImage: data\.url,\s*gallery: prev\.gallery\.filter\(\(item\) => item\.src !== prev\.coverImage\)/);
  assert.match(editor, /const uploaded = await onUploadIcon\(file\)/);
  assert.match(editor, /if \(uploaded\) setIconCropFile\(null\)/);
  assert.match(editor, /onConfirm=\{saveCroppedIcon\}/);
});

test("product save clears legacy cover aliases and publishes new managed media only after persistence", async () => {
  const product = await read("lib/admin/product-management.ts");
  assert.match(product, /coverImage: args\.coverImage,\s*cover: args\.coverImage,\s*image: args\.coverImage/);
  assert.match(product, /coverImage: coverImage \|\| null/);
  assert.match(product, /gallery: gallery as Prisma\.InputJsonValue/);
  const attachCalls = product.match(/await markManagedMediaAttachedFromValue\(\{ coverImage, iconImage, gallery,/g) ?? [];
  assert.equal(attachCalls.length, 2);
  assert.match(product, /const hasExplicitCover = Object\.prototype\.hasOwnProperty\.call\(payload, "coverImage"\)/);
  assert.match(product, /const iconImage = Object\.prototype\.hasOwnProperty\.call\(payload, "iconImage"\)/);
});
