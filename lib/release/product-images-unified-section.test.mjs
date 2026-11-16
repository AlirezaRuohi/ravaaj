import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../../components/creator/ProductSubmitForm.tsx", import.meta.url), "utf8");
const start = source.indexOf('<SectionCard title="تصاویر محصول"');
const galleryStart = source.indexOf('<SectionCard title="گالری تصاویر (الزامی)"', start);
const videoStart = source.indexOf('<SectionCard title="ویدیو معرفی (اختیاری)"', galleryStart);
const images = source.slice(start, galleryStart);
const gallery = source.slice(galleryStart, videoStart);

test("icon and required cover share one responsive section", () => {
  assert.ok(start >= 0 && galleryStart > start);
  assert.match(images, /lg:grid-cols-2/);
  assert.match(images, /آیکون محصول/);
  assert.match(images, /کاور محصول/);
  assert.match(images, /الزامی/);
  assert.match(images, /openUploadRule\(MEDIA_UPLOAD_RULES\.icon/);
  assert.match(images, /openUploadRule\(MEDIA_UPLOAD_RULES\.cover/);
  assert.match(images, /onDrop=\{\(files\) => void uploadIcon\(files\[0\]\)\}/);
  assert.match(images, /onDrop=\{\(files\) => void uploadCover\(files\[0\]\)\}/);
  assert.match(images, /aria-label="حذف آیکون محصول"/);
  assert.match(images, /aria-label="حذف تصویر کاور"/);
  assert.match(images, /data-product-field="coverImageUrl"/);
  assert.equal((images.match(/<SectionCard\b/g) ?? []).length, 1);
});

test("icon and cover switch exclusively between upload and preview states", () => {
  assert.match(images, /\{form\.iconImageUrl \? \(\s*<div className="min-w-0 overflow-hidden rounded-\[1\.5rem\] border border-violet-200 bg-white">/);
  assert.match(images, /\{form\.coverImageUrl \? \(\s*<div className="min-w-0 overflow-hidden rounded-\[1\.5rem\] border border-violet-200 bg-white">/);
  assert.match(images, /<RuntimeImage src=\{form\.iconImageUrl\}/);
  assert.match(images, /<RuntimeImage src=\{form\.coverImageUrl\}/);
  assert.match(images, /<UploadDropZone[\s\S]*?title="آپلود آیکون"/);
  assert.match(images, /<UploadDropZone[\s\S]*?title="آپلود تصویر کاور"/);
  assert.equal((images.match(/>\s*تغییر تصویر\s*<\/button>/g) ?? []).length, 2);
  assert.equal((images.match(/border-t border-violet-200 bg-violet-100\/80/g) ?? []).length, 2);
  assert.equal((images.match(/overflow-hidden rounded-\[1\.5rem\] border border-violet-200 bg-white/g) ?? []).length, 2);
  assert.match(images, /aria-label="حذف آیکون محصول"/);
  assert.match(images, /aria-label="حذف تصویر کاور"/);
  // Each field shows its spinner only for its own upload. Other uploads
  // temporarily disable the control without displaying a false spinner.
  assert.match(images, /title="آپلود آیکون"\s+description=[^\n]+\n\s+busy=\{busy === "icon"\}\s+disabled=\{Boolean\(busy\)\}/);
  assert.match(images, /title="آپلود تصویر کاور"\s+description=[^\n]+\n\s+busy=\{busy === "cover"\}\s+disabled=\{Boolean\(busy\)\}/);
  assert.doesNotMatch(images, /busy=\{Boolean\(busy\)\}/);
  assert.match(source, /function UploadDropZone\(\{[\s\S]*?disabled = busy,/);
  assert.match(source, /<FileDropPasteArea ariaLabel=\{title\} disabled=\{disabled\}/);
});

test("gallery remains a separate section with its original controls and limits", () => {
  assert.ok(galleryStart > start && videoStart > galleryStart);
  assert.match(gallery, /form\.galleryUrls\.map\(/);
  assert.match(gallery, /FileDropPasteArea ariaLabel="گالری محصول" multiple/);
  assert.match(gallery, /sm:col-span-2/);
  assert.match(gallery, /min-h-36 h-full w-full min-w-0/);
  assert.match(gallery, /whitespace-nowrap">افزودن تصویر<\/span>/);
  assert.match(gallery, /uploadGallery\(files\)/);
  assert.match(gallery, /حداکثر ۱۰ تصویر — هر تصویر حداکثر ۵MB/);
  assert.match(gallery, /aria-label="حذف تصویر"/);
  assert.doesNotMatch(gallery, /title="تصاویر محصول"/);
});
