import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("shared cropper supports shrinking images below 100%, keeps them movable, and exports the visible frame", async () => {
  const cropper = await read("components/forms/SquareImageCropper.tsx");
  assert.match(cropper, /Math\.max\(0\.25, Number\.isFinite\(value\)/);
  assert.match(cropper, /type="range" min=\{0\.25\} max=\{4\}/);
  assert.match(cropper, /type="number" min=\{25\} max=\{400\}/);
  assert.match(cropper, /Math\.min\(Math\.max\(0, viewport - imageWidth\), Math\.max\(Math\.min\(0, viewport - imageWidth\), position\.x\)\)/);
  assert.match(cropper, /Math\.min\(Math\.max\(0, viewportHeight - imageHeight\), Math\.max\(Math\.min\(0, viewportHeight - imageHeight\), position\.y\)\)/);
  assert.match(cropper, /context\.fillRect\(0, 0, output, outputHeight\)/);
  assert.match(cropper, /context\.drawImage\(image, offset\.x \* outputScaleX, offset\.y \* outputScaleY, displayW \* outputScaleX, displayH \* outputScaleY\)/);
});

test("registered product icon, cover and gallery images can be re-opened directly for crop edits", async () => {
  const editor = await read("app/admin/_components/ProductAdminClient.tsx");
  assert.match(editor, /async function editSavedImage\(kind: "icon" \| "cover" \| "gallery", url: string\)/);
  assert.match(editor, /await fetch\(absoluteUrl\.toString\(\)/);
  assert.match(editor, /credentials: absoluteUrl\.origin === window\.location\.origin \? "same-origin" : "omit"/);
  assert.match(editor, /const imageFile = new File\(\[blob\]/);
  assert.match(editor, /onClick=\{\(\) => void editSavedImage\("icon", draft\.iconImage\)\}/);
  assert.match(editor, /onClick=\{\(\) => void editSavedImage\("cover", draft\.coverImage\)\}/);
  assert.match(editor, /item\.src === draft\.coverImage \? "cover" : "gallery"/);
  assert.match(editor, /onConfirm=\{saveCroppedGallery\}/);
  assert.match(editor, /gallery: prev\.gallery\.map\(\(item\) => item\.src === oldUrl \? \{ \.\.\.item, src: newUrl \} : item\)/);
  assert.match(editor, /onUploadGalleryFile: \(file: File\) => Promise<string>/);
  assert.match(editor, /Boolean\(galleryCropFile\) \|\| Boolean\(coverCropFile\) \|\| Boolean\(iconCropFile\)/);
});

test("saved-image editing rejects invalid protocols, oversized and unsupported sources", async () => {
  const editor = await read("app/admin/_components/ProductAdminClient.tsx");
  assert.match(editor, /\["http:", "https:"\]\.includes\(absoluteUrl\.protocol\)/);
  assert.match(editor, /if \(reportedSize > maxBytes\)/);
  assert.match(editor, /if \(!blob\.size \|\| blob\.size > maxBytes\)/);
  assert.match(editor, /const supportedMime = \["image\/jpeg", "image\/png", "image\/webp"\]/);
  assert.match(editor, /مرورگر اجازه دسترسی به فایل اصلی را نمی‌دهد/);
});
