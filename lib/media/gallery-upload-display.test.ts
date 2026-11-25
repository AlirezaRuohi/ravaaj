import assert from "node:assert/strict";
import test from "node:test";
import { galleryUploadDisplay } from "./gallery-upload-display";

test("single image uses singular labels and no zero counter or zero percent", () => {
  const pending = galleryUploadDisplay({ total: 1, completed: 0, failed: 0, active: true, currentIndex: -1, percentage: 0 });
  assert.equal(pending.summary, null);
  assert.equal(pending.percentageLabel, null);
  assert.equal(pending.progressLabel, "آماده‌سازی تصویر…");
  const sending = galleryUploadDisplay({ total: 1, completed: 0, failed: 0, active: true, currentIndex: 0, percentage: 95 });
  assert.equal(sending.title, "در حال آپلود تصویر گالری");
  assert.equal(sending.progressLabel, "در حال ارسال تصویر");
  assert.equal(sending.summary, null);
  assert.equal(sending.percentageLabel, "۹۵٪");
});

test("multiple images show a count only after the first image is processed", () => {
  const initial = galleryUploadDisplay({ total: 3, completed: 0, failed: 0, active: true, currentIndex: 0, percentage: 0 });
  assert.equal(initial.summary, "۳ تصویر انتخاب شده");
  assert.equal(initial.percentageLabel, null);
  const next = galleryUploadDisplay({ total: 3, completed: 1, failed: 0, active: true, currentIndex: 1, percentage: 40 });
  assert.equal(next.summary, "۱ از ۳ تصویر بررسی شد");
  assert.equal(next.progressLabel, "در حال ارسال تصویر ۲");
});

test("success and failure stay truthful without zero counts", () => {
  const success = galleryUploadDisplay({ total: 1, completed: 1, failed: 0, active: false, currentIndex: -1, percentage: 100 });
  assert.equal(success.title, "تصویر گالری آپلود شد");
  assert.equal(success.summary, null);
  assert.equal(success.percentageLabel, "۱۰۰٪");
  const failure = galleryUploadDisplay({ total: 1, completed: 0, failed: 1, active: false, currentIndex: -1, percentage: 0 });
  assert.equal(failure.title, "آپلود تصویر ناموفق بود");
  assert.equal(failure.percentageLabel, null);
  assert.equal(failure.summary, null);
  const mixed = galleryUploadDisplay({ total: 2, completed: 1, failed: 1, active: false, currentIndex: -1, percentage: 100 });
  assert.equal(mixed.summary, "۲ از ۲ تصویر بررسی شد · ۱ ناموفق");
});
