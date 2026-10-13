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
  assert.doesNotMatch(additional, /<TeamPortrait name="امیر احمدی"/);
  assert.doesNotMatch(additional, /نگاه ما به فروش|شنیدن نیازها، مشاوره شفاف و کمک به یک انتخاب درست/);
  assert.match(portrait, /onError=\{\(\) => setImageFailed\(true\)\}/);
  assert.match(portrait, /!imageFailed/);
  assert.match(portrait, /role="img"/);
  assert.match(portrait, /object-cover/);
});

test("Youna's profile includes her exact GitHub link with safe external navigation", () => {
  const additional = read("app/about/AdditionalTeamMembers.tsx");
  const younaCard = additional.split('>امیر احمدی</h3>')[0];

  assert.match(younaCard, /href="https:\/\/github\.com\/youna-sbg"/);
  assert.match(younaCard, /aria-label="گیت‌هاب یونا صباغیان"/);
  assert.match(younaCard, /target="_blank"/);
  assert.match(younaCard, /rel="noreferrer noopener"/);
  assert.match(younaCard, /className=\{\x60\$\{styles\.socialLink\}/);
});

test("team image backgrounds target specific members without leaking to other cards", () => {
  const page = read("app/about/page.tsx");
  const photos = read("app/about/about-team-photos.module.css");
  const additional = read("app/about/AdditionalTeamMembers.tsx");

  assert.match(page, /data-team-photo="alireza"/);
  assert.match(page, /data-team-placeholder="mahyar"/);
  assert.doesNotMatch(page, /data-team-photo="mahyar"/);
  assert.match(page, /بدون تصویر/);
  assert.match(photos, /\[data-team-photo="alireza"\]/);
  assert.match(photos, /\[data-team-placeholder="mahyar"\]/);
  assert.doesNotMatch(photos, /\[class\*="memberPhotoViolet"\]|\[class\*="memberPhotoAmber"\]/);
  assert.match(photos, /alireza-rohi\.webp/);
  assert.doesNotMatch(photos, /mahyar-shabannia\.webp/);
  assert.match(additional, /imageSrc="\/images\/about\/team\/youna-sabbaghian\.webp"/);
  assert.equal((additional.match(/styles\.memberPhotoSlot/g) ?? []).length, 1);
  assert.doesNotMatch(additional, /<TeamPortrait name="امیر احمدی"|initials="ا ا"/);
});

test("Mahyar keeps the portrait frame but shows only the missing-image label", () => {
  const page = read("app/about/page.tsx");
  const photos = read("app/about/about-team-photos.module.css");
  const additional = read("app/about/AdditionalTeamMembers.tsx");

  assert.match(page, /data-team-placeholder="mahyar"/);
  assert.match(page, /aria-label="بدون تصویر برای مهدیار شعبان‌نیا"/);
  assert.match(page, />\s*بدون تصویر\s*<\/div>/);
  assert.doesNotMatch(page, /data-team-photo="mahyar"/);
  assert.doesNotMatch(photos, /mahyar-shabannia\.webp/);
  assert.match(photos, /\[data-team-placeholder="mahyar"\]/);
  assert.match(additional, /امیر احمدی/);
  assert.doesNotMatch(additional, /نگاه ما به فروش|شنیدن نیازها، مشاوره شفاف و کمک به یک انتخاب درست/);
});
