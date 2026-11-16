import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../../components/creator/ProductSubmitForm.tsx", import.meta.url), "utf8");
const badgeSection = source.split('title="نشان‌ها و مجوزها"')[1]?.split('title="محصولات مرتبط"')[0] ?? "";

test("badge editor offers image upload only, not direct image URLs", () => {
  assert.ok(badgeSection, "badge editor section must exist");
  assert.match(badgeSection, /<FileDropPasteArea[\s\S]*?onFiles=\{\(files\) => \{ void uploadBadgeImage\(files\[0\]\); \}\}/);
  assert.match(badgeSection, /openUploadRule\(MEDIA_UPLOAD_RULES\.badge/);
  assert.doesNotMatch(badgeSection, /لینک مستقیم تصویر|badgeImageSource|setBadgeImageSource/);
  assert.doesNotMatch(source, /const \[badgeImageSource, setBadgeImageSource\]/);
  assert.match(source, /await uploadToServer\(file, "image", "badge"\)/);
});

test("badge saved-items panel exists only when at least one badge is present", () => {
  assert.match(badgeSection, /\{form\.badges\.length > 0 \? \(\s*<aside[^>]*aria-label="نشان‌های ثبت‌شده"/);
  assert.match(badgeSection, /form\.badges\.map\(\(badge, index\) =>/);
  assert.match(badgeSection, /onClick=\{\(\) => editBadge\(index\)\}/);
  assert.match(badgeSection, /onClick=\{\(\) => removeBadge\(index\)\}/);
});

test("badge input keeps identity, reference, description, and edit flow", () => {
  assert.match(badgeSection, /عنوان نشان/);
  assert.match(badgeSection, /لینک مرجع \(اختیاری\)/);
  assert.match(badgeSection, /توضیح کوتاه/);
  assert.match(badgeSection, /onClick=\{saveBadge\}/);
  assert.match(source, /setBadgeImageInput\(badge\.imageUrl \|\| ""\)/);
  assert.match(source, /badges: \[\.\.\.current\.badges, nextBadge\]\.slice\(0, 8\)/);
});
