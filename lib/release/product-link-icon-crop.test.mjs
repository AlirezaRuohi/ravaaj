import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("long product detail links truncate within the product information card", async () => {
  const card = await read("components/products/RavajProductDetailPage.tsx");
  const link = await read("components/shared/PublicExternalValue.tsx");
  assert.match(card, /ProductInfoCard/);
  assert.match(card, /w-full min-w-0 overflow-hidden rounded-\[1\.5rem\]/);
  assert.match(card, /grid w-full min-w-0 grid-cols-1 items-center/);
  assert.match(card, /sm:grid-cols-\[minmax\(0,0\.9fr\)_minmax\(0,1\.5fr\)\]/);
  assert.match(link, /inline-flex w-full min-w-0 max-w-full/);
  assert.match(link, /overflow-hidden rounded-lg/);
  assert.match(link, /relative block min-w-0 flex-1 truncate/);
  assert.match(link, /title=\{display\}/);
  assert.match(link, /href=\{href\}/);
});

test("shared icon cropper preserves focus on zoom and allows exact position changes", async () => {
  const cropper = await read("components/forms/SquareImageCropper.tsx");
  assert.match(cropper, /const sourceCenterX = \(viewport \/ 2 - offset\.x\) \/ effectiveScale/);
  assert.match(cropper, /const sourceCenterY = \(viewportHeight \/ 2 - offset\.y\) \/ effectiveScale/);
  assert.match(cropper, /viewportHeight = viewport/);
  assert.match(cropper, /setOffset\(clampOffset\(\{/);
  assert.match(cropper, /setZoom\(nextZoom\)/);
  assert.match(cropper, /onPointerMove=\{onPointerMove\}/);
  assert.match(cropper, /touchAction: "none"/);
  assert.match(cropper, /type="range" min=\{0\.25\} max=\{4\}/);
  assert.match(cropper, /aria-label="درصد زوم تصویر"/);
  assert.match(cropper, /"بالا", Icon: ArrowUp/);
  assert.match(cropper, /"پایین", Icon: ArrowDown/);
  assert.match(cropper, /"چپ", Icon: ArrowLeft/);
  assert.match(cropper, /"راست", Icon: ArrowRight/);
  assert.match(cropper, /drawImage\(/);
  assert.doesNotMatch(cropper, /cursor: drag\.current/);
});

test("both admin product icon and admin profile avatar use the same drag-to-position cropper", async () => {
  const editor = await read("app/admin/_components/ProductAdminClient.tsx");
  const avatar = await read("app/admin/_components/AdminAvatarUploadField.tsx");
  assert.match(editor, /<SquareImageCropper/);
  assert.match(editor, /setIconCropFile\(file\)/);
  assert.match(avatar, /<SquareImageCropper/);
  assert.match(avatar, /outputMimeType="image\/png"/);
  assert.match(avatar, /onBusyChange\?\.\(true\)/);
  assert.match(avatar, /if \(uploaded\) onBusyChange\?\.\(false\)/);
});
