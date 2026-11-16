import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const form = read("../../components/creator/ProductSubmitForm.tsx");
const toast = read("../../components/creator/GalleryBatchUploadToast.tsx");
const client = read("../media/client-upload.ts");
const galleryUI = form.split('<SectionCard title="گالری تصاویر (الزامی)"')[1]?.split('<SectionCard title="ویدیو معرفی (اختیاری)"')[0] ?? "";
const galleryUpload = form.split("async function uploadGallery(files: File[])")[1]?.split("async function uploadVideo")[0] ?? "";

test("the add-image tile occupies exactly one square grid cell", () => {
  assert.match(galleryUI, /grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6/);
  assert.match(galleryUI, /<FileDropPasteArea ariaLabel="گالری محصول" multiple/);
  assert.doesNotMatch(galleryUI, /sm:col-span-2/);
  assert.match(galleryUI, /className="flex aspect-square h-full w-full min-w-0/);
  assert.match(galleryUI, /disabled=\{busy\.gallery\}/);
});

test("gallery uploads serially with one batch and saves each successful image", () => {
  assert.match(galleryUpload, /for \(const \[index, file\] of selected\.entries\(\)\)/);
  assert.match(galleryUpload, /await uploadToServer\(file, "image", "gallery", \{/);
  assert.doesNotMatch(galleryUpload, /Promise\.all\(/);
  assert.match(galleryUpload, /setForm\(\(current\) => \(\{\s*\.\.\.current,\s*galleryUrls: \[\.\.\.current\.galleryUrls, data\.url\]/);
  assert.match(galleryUpload, /updateItem\(index, "success"\)/);
  assert.match(galleryUpload, /updateItem\(index, "failed"\)/);
  assert.match(galleryUpload, /endUpload\("gallery"\)/);
});

test("the progress toast shows all batch entries, status tones and only one overall progress bar", () => {
  assert.match(toast, /batch\.items\.map\(\(item, index\) =>/);
  assert.equal((toast.match(/role="progressbar"/g) ?? []).length, 1);
  assert.match(toast, /CheckCircle2 aria-label="موفق"/);
  assert.match(toast, /Loader2 aria-label="در حال آپلود"/);
  assert.match(toast, /Circle aria-label="در انتظار"/);
  assert.match(toast, /text-slate-950/);
  assert.match(toast, /text-slate-400/);
  assert.match(toast, /text-emerald-700/);
  assert.match(toast, /aria-valuenow=\{Math\.round\(percentage\)\}/);
  assert.match(form, /<GalleryBatchUploadToast/);
  assert.match(form, /Math\.min\(progress, 95\)/);
  assert.match(form, /completedGalleryBatchId/);
});

test("one batch toast replaces per-file notifications while preserving real byte progress", () => {
  assert.match(galleryUpload, /suppressGlobalProgress: true/);
  assert.match(galleryUpload, /onProgress: \(progress\) => updateItem\(index, "uploading", progress\.percentage\)/);
  assert.match(client, /suppressGlobalProgress\?: boolean/);
  assert.match(client, /if \(!options\.suppressGlobalProgress\)/);
  assert.match(client, /if \(!effectiveOptions\.suppressGlobalProgress\)/);
  assert.match(client, /function uploadToServerWithProgress/);
  assert.match(client, /xhr\.upload\.onprogress = \(event\) =>/);
  assert.match(client, /options\.onProgress\?\.\(\{/);
  assert.match(client, /serverCapabilities\.transport === "server"/);
});
