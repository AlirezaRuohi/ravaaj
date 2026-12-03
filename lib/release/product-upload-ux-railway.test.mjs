import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(source) {
  return readFileSync(new URL(source, import.meta.url), "utf8");
}

const form = read("../../components/creator/ProductSubmitForm.tsx");
const related = read("../../components/creator/RelatedProductsEditor.tsx");
const layout = read("../../app/layout.tsx");
const toast = read("../../components/dashboard/DashboardToast.tsx");
const progress = read("../../components/media/MediaUploadProgress.tsx");
const client = read("../media/client-upload.ts");
const capabilities = read("../media/capabilities.ts");
const route = read("../../app/api/upload/route.ts");

test("product form never shows raw Blob errors and preserves successful gallery items", () => {
  assert.doesNotMatch(form, /throw new Error\(data\.message/);
  assert.match(form, /res\.status >= 500/);
  assert.match(form, /async function uploadGallery\(files: File\[\]\)/);
  const gallery = form.split("async function uploadGallery(files: File[])")[1]?.split("async function uploadVideo")[0];
  assert.ok(gallery);
  assert.match(gallery, /for \(const \[index, file\] of selected.entries\(\)\)/);
  assert.match(gallery, /galleryUrls: \[\.\.\.current\.galleryUrls, data\.url\]/);
  assert.doesNotMatch(gallery, /Promise\.all/);
  assert.match(gallery, /updateItem\(index, "failed"\)/);
  assert.doesNotMatch(form, /آدرس را می‌توانی بدون http یا https وارد کنی/);
});

test("next-step validation stays visible without hover and focuses the first blocked field", () => {
  assert.doesNotMatch(form, /<RequiredFieldsTooltip/);
  assert.match(form, /missingFields\.length > 0/);
  assert.match(form, /missingFields\.map\(\(message, index\)/);
  assert.match(form, /<WizardActions\s+key=\{step\}/);
  assert.match(form, /missingFields=\{getActionMissingFields\(\)\}/);
  assert.match(form, /function handleNext\(\) \{\s*if \(!validateStepForNavigation\(step\)\) return;/);
  assert.match(form, /onClick=\{isFinal \? onSubmit : onNext\}\s+disabled=\{loading\}/);
  assert.match(form, /target\?\.focus\(\);/);
  assert.match(form, /placeholder="test\.com"/);
  assert.doesNotMatch(form, /placeholder="test\.com\/product"/);
});

test("related search provides accessible custom clear control", () => {
  assert.match(related, /type="text"\s*value=\{query\}/);
  assert.match(related, /aria-label="پاک‌کردن جست‌وجو"/);
  assert.match(related, /updateQuery\(""\);\s*searchInputRef\.current\?\.focus\(\)/);
});

test("errors auto-dismiss and do not display lower-level internal upload stack messages", () => {
  assert.match(toast, /type === "error" \|\| type === "warning" \? 6500 : 4800/);
  assert.match(progress, /scheduleDismiss\(sessionId, 8000, true\)/);
  assert.doesNotMatch(progress, /message: error instanceof Error \? error\.message/);
  assert.doesNotMatch(client, /error instanceof Error && error\.message\s*\? error\.message/);
});

test("Vercel telemetry only loads inside Vercel runtime", () => {
  assert.match(layout, /process\.env\.VERCEL === "1" \? \(/);
});

test("Railway server upload requires explicit opt-in and durable public Blob token", () => {
  assert.match(capabilities, /process\.env\.MEDIA_UPLOAD_TRANSPORT\?\.trim\(\)\.toLowerCase\(\) === "server"/);
  assert.match(capabilities, /Boolean\(publicBlobToken\(\)\)/);
  assert.match(capabilities, /transport: requestedServerTransport \? "server" : "presigned"/);
  assert.match(client, /serverCapabilities\.transport === "server"/);
  assert.match(route, /directProductionUpload/);
  assert.match(route, /isPrivateMediaUsage/);
  assert.match(route, /if \(isProductionRuntime\(\) && !directProductionUpload\)/);
});
