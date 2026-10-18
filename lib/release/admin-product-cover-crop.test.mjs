import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("the shared cropper accepts a rectangular viewport and exports exact landscape dimensions", async () => {
  const src = await read("components/forms/SquareImageCropper.tsx");
  assert.match(src, /viewportHeight\?: number/);
  assert.match(src, /outputHeight\?: number/);
  assert.match(src, /viewportHeight = viewport/);
  assert.match(src, /outputHeight = output/);
  assert.match(src, /Math\.max\(viewport \/ natural\.w, viewportHeight \/ natural\.h\)/);
  assert.match(src, /const sourceCenterY = \(viewportHeight \/ 2 - offset\.y\) \/ effectiveScale/);
  assert.match(src, /canvas\.width = output/);
  assert.match(src, /canvas\.height = outputHeight/);
  assert.match(src, /const outputScaleY = outputHeight \/ viewportHeight/);
  assert.match(src, /context\.drawImage\(image, offset\.x \* outputScaleX, offset\.y \* outputScaleY, displayW \* outputScaleX, displayH \* outputScaleY\)/);
  assert.match(src, /const successful = await onConfirm\(blob\)/);
  assert.match(src, /if \(successful === false\) throw new Error/);
  assert.match(src, /if \(outputMimeType === "image\/jpeg"\)/);
});

test("admin product cover upload requires cropping and validation before server persistence", async () => {
  const src = await read("app/admin/_components/ProductAdminClient.tsx");
  assert.match(src, /const \[coverCropFile, setCoverCropFile\] = useState<File \| null>\(null\)/);
  assert.match(src, /validateUploadFile\(file, MEDIA_UPLOAD_RULES\.cover\)/);
  assert.match(src, /<SquareImageCropper[\s\S]*?viewport=\{272\}[\s\S]*?viewportHeight=\{153\}[\s\S]*?output=\{1280\}[\s\S]*?outputHeight=\{720\}/);
  assert.match(src, /title="تنظیم قاب کاور محصول"/);
  assert.match(src, /outputMimeType="image\/jpeg"/);
  assert.match(src, /onConfirm=\{saveCroppedCover\}/);
  assert.match(src, /const completed = await onUploadCover\(file\)/);
  assert.match(src, /if \(completed\) \{\s*setCoverCropFile\(null\)/);
  assert.match(src, /selectCoverForCrop\(e\.target\.files\?\.\[0\]\)/);
  assert.doesNotMatch(src, /void onUploadCover\(e\.target\.files\?\.\[0\]\)/);
  assert.match(src, /Boolean\(galleryCropFile\) \|\| Boolean\(coverCropFile\) \|\| Boolean\(iconCropFile\)/);
  assert.match(src, /relative aspect-video w-full overflow-hidden rounded-2xl/);
});

test("existing square icon and avatar crop remain compatible", async () => {
  const src = await read("components/forms/SquareImageCropper.tsx");
  const admin = await read("app/admin/_components/ProductAdminClient.tsx");
  const avatar = await read("app/admin/_components/AdminAvatarUploadField.tsx");
  assert.match(src, /viewportHeight = viewport/);
  assert.match(src, /outputHeight = output/);
  assert.match(admin, /title="تنظیم آیکون محصول"/);
  assert.match(avatar, /title="تنظیم قاب تصویر کاربر"/);
});
