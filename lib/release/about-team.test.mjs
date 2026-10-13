import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative) => readFileSync(new URL("../../" + relative, import.meta.url), "utf8");

test("about page lists four team members and preserves existing profiles", () => {
  const page = read("app/about/page.tsx");
  const additional = read("app/about/AdditionalTeamMembers.tsx");

  assert.match(page, /حالا چهار نفریم/);
  assert.doesNotMatch(page, /فعلاً دو نفریم|تیم رواج دو نفره است/);
  assert.match(page, /علیرضا روحی/);
  assert.match(page, /مهدیار شعبان‌نیا/);
  assert.match(page, /<AdditionalTeamMembers \/>/);
  assert.match(additional, /یونا صباغیان/);
  assert.match(additional, /مهندس هوش مصنوعی/);
  assert.match(additional, /امیر احمدی/);
  assert.match(additional, /مشاور و مدیر فروش/);
});

test("Youna's WebP portrait loads from the team image directory with a safe fallback", () => {
  const additional = read("app/about/AdditionalTeamMembers.tsx");
  const portrait = read("app/about/TeamPortrait.tsx");

  assert.match(additional, /imageSrc="\/images\/about\/team\/youna-sabbaghian\.webp"/);
  assert.match(additional, /<TeamPortrait name="امیر احمدی" initials="ا ا" tone="sky" \/>/);
  assert.match(portrait, /onError=\{\(\) => setImageFailed\(true\)\}/);
  assert.match(portrait, /!imageFailed/);
  assert.match(portrait, /role="img"/);
  assert.match(portrait, /object-cover/);
});
