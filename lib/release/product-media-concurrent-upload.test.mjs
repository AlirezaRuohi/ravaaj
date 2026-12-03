import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../../components/creator/ProductSubmitForm.tsx", import.meta.url), "utf8");
const step3 = source.split("function Step3(")[1]?.split("\nfunction Step4(")[0] ?? "";
const imageCards = source.split('<SectionCard title="تصاویر محصول"')[1]?.split('<SectionCard title="گالری تصاویر (الزامی)"')[0] ?? "";

test("multiple media uploads have independent state flags and per-kind synchronous locks", () => {
  assert.match(source, /type ProductMediaBusy = Record<ProductMediaKind, boolean>/);
  assert.match(source, /icon: false,\s*cover: false,\s*gallery: false,\s*video: false,\s*docs: false/);
  assert.match(step3, /activeUploadsRef = useRef\(new Set<ProductMediaKind>\(\)\)/);
  assert.match(step3, /activeUploadsRef\.current\.has\(kind\)/);
  assert.match(step3, /setBusy\(\(current\) => \(\{ \.\.\.current, \[kind\]: true \}\)\)/);
  assert.match(step3, /setBusy\(\(current\) => \(\{ \.\.\.current, \[kind\]: false \}\)\)/);
  assert.doesNotMatch(step3, /setBusy\(""\)/);
});

test("uploading a cover never disables or spins the icon and vice versa", () => {
  assert.match(imageCards, /title="آپلود آیکون"[\s\S]*?busy=\{busy\.icon\}\s+disabled=\{busy\.icon\}/);
  assert.match(imageCards, /title="آپلود تصویر کاور"[\s\S]*?busy=\{busy\.cover\}\s+disabled=\{busy\.cover\}/);
  assert.match(imageCards, /disabled=\{busy\.icon\}/);
  assert.match(imageCards, /disabled=\{busy\.cover\}/);
  assert.doesNotMatch(imageCards, /disabled=\{Boolean\(busy\)\}/);
  assert.match(step3, /if \(!beginUpload\("icon"\)\) return;/);
  assert.match(step3, /if \(!beginUpload\("cover"\)\) return;/);
  assert.match(step3, /endUpload\("icon"\)/);
  assert.match(step3, /endUpload\("cover"\)/);
});

test("wizard remains disabled until every concurrent upload finishes", () => {
  assert.match(source, /const anyMediaBusy = Object\.values\(mediaBusy\)\.some\(Boolean\)/);
  assert.match(source, /if \(anyMediaBusy\) \{/);
  assert.match(source, /loading=\{loading \|\| draftSaving \|\| anyMediaBusy\}/);
  assert.match(source, /disabled=\{loading \|\| draftSaving \|\| anyMediaBusy \|\| Boolean\(draftSlug \|\| pendingIntent \|\| previousReviewSlug\)\}/);
  assert.match(source, /async function saveDraft\(\) \{\s*if \(submittingNow\.current \|\| anyMediaBusy/);
  const actions = source.slice(source.indexOf("function WizardActions("), source.indexOf("function Step1("));
  assert.match(actions, /onClick=\{onDraft\}\s+disabled=\{loading\}/);
  assert.match(actions, /onClick=\{isFinal \? onSubmit : onNext\}\s+disabled=\{loading\}/);
});

test("gallery retains serialized batch uploads and separate busy status", () => {
  const galleryUpload = step3.split("async function uploadGallery(files: File[])")[1]?.split("async function uploadVideo")[0] ?? "";
  assert.match(galleryUpload, /if \(busy\.gallery\) return;/);
  assert.match(galleryUpload, /for \(const \[index, file\] of selected.entries\(\)\)/);
  assert.match(galleryUpload, /galleryUrls: \[\.\.\.current\.galleryUrls, data\.url\]/);
  assert.match(galleryUpload, /endUpload\("gallery"\)/);
  assert.match(imageCards, /data-product-field="coverImageUrl"/);
});
